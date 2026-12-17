// fork-only diagnostics, never for upstream
import '../../driver/dse';
import { dse } from '../../driver/dse';
import { ev } from '../../driver/page';
const log = (tag: string, o: unknown): void => console.log(`DIAG@@ ${tag} ${JSON.stringify(o)}`);
export function run(n: number): void {
	describe(`diag ${n}`, () => {
		for (const part of [1, 2, 3, 4, 5]) it(`[DIAG-R${n}x${part}] reload window`, async () => {
			await dse.openNote('Stamina/basic.md');
			// parts 1-3: as it is; 4: configTs forced old (a reload is certain); 5: the same, with the value saved at once
			for (let i = 0; i < (part < 4 ? 16 : 4); i++) {
				const gap = [20, 100, 200, 300][i % 4];
				const r = await ev<unknown>(`(async () => { const v = app.vault, a = v.adapter, sleep = (ms) => new Promise((r) => setTimeout(r, ms)); v.setConfig('trashOption', 'system'); v.setConfig('trashOption', 'local'); const old = v.configTs; while (v.configTs === old) await sleep(1); const m1 = (await a.stat('.obsidian/app.json')).mtime, m2 = (await a.stat('.obsidian/appearance.json')).mtime; const ts = v.configTs; if (${part} >= 4) v.configTs = 0; await sleep(${gap}); v.setConfig('trashOption', 'none'); if (${part} === 5) await v.saveConfig(); if (${part} === 5) v.configTs = 0; const t0 = performance.now(); let at = null; while (performance.now() - t0 < 850) { if (at === null && v.getConfig('trashOption') !== 'none') at = [v.getConfig('trashOption'), Math.round(performance.now() - t0)]; await sleep(2); } return { part: ${part}, gap: ${gap}, newer: Math.max(m1, m2) > ts, d: Math.max(m1, m2) - ts, reverted: at }; })()`);
				log('reload', r);
			}
		});
	});
}
