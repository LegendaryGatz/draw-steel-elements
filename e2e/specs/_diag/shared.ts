// fork-only diagnostics, never for upstream
import { browser } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';
import { spawn, type ChildProcess } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import '../../driver/dse';
import { ev } from '../../driver/page';
import { setTrash, startSyncTest } from '../../driver/sync';
const log = (tag: string, o: unknown): void => console.log(`DIAG@@ ${tag} ${JSON.stringify(o)}`);
const POLL = `const fs=require('fs');const [dir,out,ms]=process.argv.slice(1);const files=['app.json','community-plugins.json','core-plugins.json','hotkeys.json','appearance.json'];const last={};const ev=[];const end=Date.now()+Number(ms);while(Date.now()<end){for(const f of files){let s;try{s=fs.readFileSync(dir+'/'+f,'utf8')}catch(e){s='<'+e.code+'>'}if(s!==last[f]){last[f]=s;ev.push([Date.now(),f,s.length,s.slice(0,160)]);fs.writeFileSync(out,JSON.stringify(ev))}}Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,0.2)}`;
let poller: { proc: ChildProcess; out: string } | null = null;
function startPoller(): void {
	if (poller) return;
	const base = fs.realpathSync(obsidianPage.getVaultPath() as string);
	const out = path.join(base, '..', `diag-${process.pid}.json`);
	poller = { proc: spawn(process.execPath, ['-e', POLL, path.join(base, '.obsidian'), out, '14000'], { stdio: 'ignore' }), out };
}
const loadedAt = Date.now();
let pollErr = '';
try { startPoller(); } catch (e) { pollErr = String(e); }

export function run(n: number): void {
	describe(`diag ${n}`, () => {
		it(`[DIAG-C${n}] baseline`, async () => {
			if (!poller) startPoller();
			if (n === 1) {
				const src = await ev<string[]>(`(async () => { const s = await (await fetch('app.js')).text(); const out = []; for (const re of [/configTs/g, /reloadConfig=/g, /requestSaveConfig=/g]) { let m; while ((m = re.exec(s)) && out.length < 14) out.push(m.index + ': ' + s.slice(Math.max(0, m.index - 250), m.index + 500)); } return out; })()`).catch((e) => ['ERR ' + String(e)]);
				for (const s of src) log('src', s);
			}
			const t0 = Date.now();
			let err = '';
			try { await startSyncTest(); } catch (e) { err = String((e as Error).message); }
			const t1 = Date.now();
			await browser.pause(Math.max(0, 14300 - (Date.now() - loadedAt)));
			log(err ? 'start-FAIL' : 'start-ok', { n, pollErr, loadedAt, t0: t0 - loadedAt, t1: t1 - loadedAt, err, files: (JSON.parse(fs.readFileSync(poller!.out, 'utf8')) as [number, string, number, string][]).map(([t, ...r]) => [t - loadedAt, ...r]) });
		});
		if (n % 8 === 0) for (const part of [1, 2, 3]) it(`[DIAG-T${n}${part}] trash revert`, async () => {
			const delay = [0, 0, 400][part - 1];
			for (let i = 0; i < 6; i++) {
				const gap = [1900, 2000, 2050, 2100, 2300, 2600][i];
				const r = await ev<unknown>(`(async () => { const v = app.vault; const a = v.adapter; const tl = []; const t0 = performance.now(); const at = () => Math.round(performance.now() - t0); const w = a.write; a.write = async function (p, ...x) { tl.push(['write ' + p, at()]); if (${delay} && p.endsWith('appearance.json')) await new Promise((r) => setTimeout(r, ${delay})); const y = await w.call(this, p, ...x); tl.push(['written ' + p, at()]); return y; }; let last; v.setConfig('trashOption', 'system'); v.setConfig('trashOption', 'local'); await new Promise((r) => setTimeout(r, ${gap})); v.setConfig('trashOption', 'none'); tl.push(['set-none', at()]); const end = performance.now() + 3200; while (performance.now() < end) { const c = v.getConfig('trashOption'); if (c !== last) { last = c; tl.push([c, at()]); } await new Promise((r) => setTimeout(r, 2)); } a.write = w; return { part: ${part}, gap: ${gap}, reverted: last !== 'none', tl }; })()`);
				log('trash', r);
			}
			await setTrash('local');
		});
	});
}
