// fork-only stress of the #299 fixes, never for upstream
import { browser } from '@wdio/globals';
import { dse } from '../../driver/dse';
import { ev } from '../../driver/page';
import { BASIC, openMenu, openNego } from '../../driver/negotiation';
import { closeSettings, ctl, openAt } from '../../driver/settingsDrive';
import { openEditor, selectedListRow, typeKeys, waitList } from '../../driver/authoring';
const log = (tag: string, o: unknown): void => console.log(`DIAG@@ ${tag} ${JSON.stringify(o)}`);
const closes = async (): Promise<boolean> => { await browser.keys('Escape'); for (let j = 0; j < 15; j++) { if ((await ev<number>(`document.querySelectorAll('.menu').length`)) === 0) return true; await browser.pause(40); } return false; };
describe('stress', () => {
	after(async () => { await dse.setPrefs({}); });
	for (const part of [1, 2, 3, 4]) it(`[DIAG-DM${part}] menu`, async () => {
		let miss = 0; const N = 25;
		for (let i = 0; i < N; i++) {
			const root = await openNego(BASIC);
			if (part % 2) await openMenu(root);
			else { await dse.tabTo(root.control('negotiation.menu'), 60); await dse.press('Space', root.control('negotiation.menu')); await dse.waitForMenu(); }
			if (!(await closes())) { miss++; await closes(); }
		}
		log('menu', { part, miss, N });
	});
	for (const part of [1, 2, 3]) it(`[DIAG-DP${part}] picker`, async () => {
		let miss = 0; const N = 20;
		await dse.openNote('Stamina/basic.md');
		for (let i = 0; i < N; i++) {
			await openAt('settings.page.initiative-tracker');
			await dse.click(ctl('settings.initiative.default-image'));
			try {
				await dse.waitFor(`document.querySelectorAll('.suggestion-item').length > 0`, 'picker', 3000);
				await browser.keys('token'.split(''));
				await dse.waitFor(`(() => { const l = document.querySelectorAll('.suggestion-item'); return l.length === 1 && l[0].textContent === 'Settings/token.svg'; })()`, 'filter', 2500);
			} catch { miss++; }
			await browser.keys('Escape'); await browser.pause(50);
			await closeSettings();
		}
		log('pick', { part, miss, N });
	});
	for (const part of [1, 2, 3]) it(`[DIAG-DG${part}] arrows`, async () => {
		if (part === 1) await dse.setPrefs({}, { experimental: true });
		for (let i = 0; i < 18; i++) {
			await openEditor(`Authoring/diag-D-${part}-${i}.md`, '```ds-roll\n\n```\n', 'live-preview', { line: 1, ch: 0 });
			await ev(`(() => { window.__sel = []; window.__stop = performance.now() + 2500; const t0 = performance.now(); let last = null; const ids = new WeakMap(); let n = 0; const id = (o) => { if (!o) return 0; if (!ids.has(o)) ids.set(o, ++n); return ids.get(o); };
				if (!window.__kl) { window.__kl = true; window.addEventListener('keydown', (e) => window.__sel.push([Math.round(performance.now() - window.__t0), e.key]), true); } window.__t0 = t0;
				const f = () => { const l = [...document.querySelectorAll('body > .suggestion-container .suggestion-item')]; const s = l.length + '@' + l.findIndex((x) => x.classList.contains('is-selected')) + ' rows' + id(l[0]); if (s !== last) { last = s; window.__sel.push([Math.round(performance.now() - t0), s]); } if (performance.now() < window.__stop) setTimeout(f, 2); }; f(); return true; })()`);
			await typeKeys('mode: ');
			await waitList(4);
			await browser.keys(['ArrowDown', 'ArrowDown']);
			const at = await selectedListRow();
			await browser.pause(300);
			const late = await selectedListRow();
			await ev(`(window.__stop = 0, true)`);
			log(at !== 2 || late !== 2 ? 'arrow-miss' : 'arrow-ok', { i, at, late, tl: await ev(`window.__sel`) });
			await browser.keys('Escape');
		}
	});
});
