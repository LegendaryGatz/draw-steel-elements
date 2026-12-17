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
const POLL = `const fs=require('fs');const [dir,out,ms]=process.argv.slice(1);const files=['app.json','community-plugins.json','core-plugins.json','hotkeys.json','appearance.json'];const last={};const ev=[];const end=Date.now()+Number(ms);while(Date.now()<end){for(const f of files){let s;try{s=fs.readFileSync(dir+'/'+f,'utf8')}catch(e){s='<'+e.code+'>'}if(s!==last[f]){last[f]=s;ev.push([Date.now(),f,s.length,s.slice(0,160)]);fs.writeFileSync(out,JSON.stringify(ev))}}}`;
let poller: { proc: ChildProcess; out: string } | null = null;
function startPoller(): void {
	if (poller) return;
	const base = fs.realpathSync(obsidianPage.getVaultPath() as string);
	const out = path.join(base, '..', `diag-${process.pid}.json`);
	poller = { proc: spawn(process.execPath, ['-e', POLL, path.join(base, '.obsidian'), out, '9000'], { stdio: 'ignore' }), out };
}
const loadedAt = Date.now();
let pollErr = '';
try { startPoller(); } catch (e) { pollErr = String(e); }

export function run(n: number): void {
	describe(`diag ${n}`, () => {
		it(`[DIAG-C${n}] baseline`, async () => {
			if (!poller) startPoller();
			if (n === 1) {
				const fns = await ev<Record<string, string>>(`(() => { const o = {}; const add = (k, v) => { o[k] = typeof v === 'function' ? v.toString() : String(v); }; const v = app.vault; for (const k of ['setConfig','getConfig','saveConfig','reloadConfig','loadConfig','readConfigJson','writeConfigJson','readJson','writeJson','setupConfig','requestSaveConfig','onChange','onRaw']) add('vault.' + k, v[k]); for (const k of Object.getOwnPropertyNames(Object.getPrototypeOf(v))) if (/onfig|raw/i.test(k)) add('vault.' + k, v[k]); for (const k of ['write','process','queue','reconcileInternalFile','onFileChange','reconcileFile','reconcileFileInternal']) add('adapter.' + k, v.adapter[k]); for (const k of ['saveConfig','initialize','enablePluginAndSave','onRaw','setEnable']) add('plugins.' + k, app.plugins[k]); add('app.handlers', Object.keys(v._).join()); for (const h of v._?.raw ?? []) add('raw.' + Math.random(), h.fn); return o; })()`);
				for (const [k, v] of Object.entries(fns)) log('fn', [k, v.slice(0, 2500)]);
			}
			const t0 = Date.now();
			let err = '';
			try { await startSyncTest(); } catch (e) { err = String((e as Error).message); }
			const t1 = Date.now();
			await browser.pause(Math.max(0, 9300 - (Date.now() - loadedAt)));
			log(err ? 'start-FAIL' : 'start-ok', { n, pollErr, loadedAt, t0: t0 - loadedAt, t1: t1 - loadedAt, err, files: (JSON.parse(fs.readFileSync(poller!.out, 'utf8')) as [number, string, number, string][]).map(([t, ...r]) => [t - loadedAt, ...r]) });
		});
		if (n % 8 === 0) it(`[DIAG-T${n}] trash revert`, async function () {
			this.timeout(300_000);
			for (let i = 0; i < 12; i++) {
				const gap = [0, 20, 60, 150, 300, 600, 900, 1000, 1100, 1500, 2000, 2500][i % 12];
				await ev(`(async () => { app.vault.setConfig('trashOption', 'local'); await new Promise((r) => setTimeout(r, 2500)); return true; })()`);
				const r = await ev<unknown>(`(async () => { const v = app.vault; const t0 = performance.now(); const tl = []; let last; v.setConfig('trashOption', 'system'); v.setConfig('trashOption', 'local'); await new Promise((r) => setTimeout(r, ${gap})); v.setConfig('trashOption', 'none'); tl.push(['set-none', Math.round(performance.now() - t0)]); while (performance.now() - t0 < ${gap} + 2500) { const c = v.getConfig('trashOption'); if (c !== last) { last = c; tl.push([c, Math.round(performance.now() - t0)]); } await new Promise((r) => setTimeout(r, 2)); } return { gap: ${gap}, reverted: tl.length > 2, tl }; })()`);
				log('trash', r);
			}
			await setTrash('local');
		});
	});
}
