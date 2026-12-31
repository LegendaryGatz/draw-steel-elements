// TEMPORARY diagnostics for GH #293; not for the PR.
import { browser } from '@wdio/globals';
import { dse } from '../../driver/dse';
import { FRESH } from '../../driver/montage';

const STATE = `(() => {
	const reg = app.plugins.plugins['draw-steel-elements'].viewRegistry;
	const leaves = [window.__p293A, window.__p293B].filter(Boolean);
	const held = (e) => leaves.map((l) => (l.view.previewMode?.renderer?.sections ?? []).some((x) => x.el?.contains(e.root)));
	return {
		modal: [document, window.__p293B?.view.containerEl.ownerDocument].some((d) => !!d?.querySelector('.modal-container .dse-modal')),
		notices: [...new Set([document, window.__p293B?.view.containerEl.ownerDocument].filter(Boolean))].flatMap((d) => Array.from(d.querySelectorAll('.notice'))).map((n) => n.textContent),
		watched: window.__p293 ? { loaded: window.__p293.view._loaded, released: window.__p293.released, by: window.__p293.releasedBy, connected: window.__p293.root.isConnected,
			childGone: window.__p293.host.renderChildGone, childLoaded: window.__p293.host.renderChildLoaded, docId: window.__p293.host.docId,
			windowOpener: !!window.__p293.view.windowOpener, inSectionsOf: held(window.__p293), inPane: leaves.findIndex((l) => l.view.containerEl.contains(window.__p293.root)), heroes: window.__p293.root.querySelectorAll('.dse-mt__cell').length } : null,
		entries: reg.liveEntries().map((e) => ({ docId: e.host.docId, connected: e.root.isConnected, inPane: leaves.findIndex((l) => l.view.containerEl.contains(e.root)), inSectionsOf: held(e), cells: e.root.querySelectorAll('.dse-mt__cell').length, me: e === window.__p293 })),
		leaves: leaves.map((l) => { const p = l.view.previewMode, r = p?.renderer; return { mode: l.view.getMode?.(), active: l === app.workspace.activeLeaf, docId: p?.docId, shown: !!r?.previewEl?.offsetParent,
			sameText: r?.lastText === r?.text, parsing: r?.parsing, async: r?.asyncSections?.length, queued: !!r?.queued, sections: r?.sections?.length, children: p?._children?.length,
			roots: l.view.containerEl.querySelectorAll('[data-dse-element="montage"]').length }; }),
	};
})()`;
const EDITOR = `(() => { const ed = window.__p293B.view.editor; const t = ed.getValue(); const at = t.indexOf('current_round:'); const pos = ed.offsetToPos(at); ed.replaceRange('  - name: Osric\\n    skills_used: []\\n', pos); return true; })()`;
const DISK = `(async () => { await app.vault.process(app.vault.getAbstractFileByPath(${JSON.stringify(FRESH)}), (c) => c.replace('current_round:', '  - name: Osric\\n    skills_used: []\\ncurrent_round:')); return true; })()`;
const split = (state: object, how: string) =>
	`(async () => { const a = window.__p293A; const leaf = ${how.includes('popout') ? "app.workspace.openPopoutLeaf()" : "app.workspace.getLeaf('split', 'vertical')"}; window.__p293B = leaf; await leaf.setViewState({ type: 'markdown', state: ${JSON.stringify({ file: FRESH, ...state })}, active: false }); if (${!how.includes('keepB')}) app.workspace.setActiveLeaf(a, { focus: true }); return true; })()`;
const CLEANUP = `(() => { document.querySelectorAll('.modal-container .modal-close-button').forEach((x) => x.click()); window.__p293B?.detach(); window.__p293 = window.__p293A = window.__p293B = undefined; return true; })()`;

describe('GH #293 probe', () => {
	const cases: Array<[string, { mode?: 'live-preview' }, object | null, string, string?]> = [
		['A reading, B live preview, edit in B', {}, { mode: 'source', source: false }, EDITOR],
		['A reading, B live preview, edit on disk', {}, { mode: 'source', source: false }, DISK],
		['A reading, B reading, edit on disk', {}, { mode: 'preview' }, DISK],
		['A reading alone, edit on disk', {}, null, DISK],
		['A live preview, B source, edit in B', { mode: 'live-preview' }, { mode: 'source', source: true }, EDITOR],
		['popout B live preview, edit in B', {}, { mode: 'source', source: false }, EDITOR, 'popout'],
		['B made active before the edit', {}, { mode: 'source', source: false }, EDITOR, 'activateB'],
		['B stays active, window opened by script in A', {}, { mode: 'source', source: false }, EDITOR, 'keepB'],
		['hidden live preview copy in A, edit in B', {}, { mode: 'source', source: false }, EDITOR, 'hidden'],
		['hidden live preview copy in A alone, edit on disk', {}, null, DISK, 'hidden'],
		['two edits, second after 700 ms', {}, { mode: 'source', source: false }, EDITOR, 'typing'],
	];
	for (const [name, open, b, edit, how = ''] of cases) {
		it(`[P293-X] ${name}`, async () => {
			await dse.openNote(FRESH, open);
			await dse.externalEdit(FRESH, 'c'); // marks the note as edited by the test
			await dse.page(`(() => { window.__p293A = app.workspace.getMostRecentLeaf(); window.__p293B = undefined; return true; })()`);
			try {
			if (b) await dse.page(split(b, how));
			await browser.pause(1200);
			await dse.page(`(() => { const el = Array.from(window.__p293A.view.containerEl.querySelectorAll('[data-dse-control="montage.chrome.set-limits"]')).find((x) => x.closest('${open.mode || how === 'hidden' ? '.markdown-source-view' : '.markdown-reading-view'}')); el.focus(); el.click(); return true; })()`);
			await browser.pause(400);
			await dse.page(`(() => { const reg = app.plugins.plugins['draw-steel-elements'].viewRegistry; window.__p293 = reg.liveEntries().find((e) => e.view.windowOpener) ?? null; return !!window.__p293; })()`);
			const log: Record<string, unknown> = { before: await dse.page(STATE) };
			if (how === 'activateB') await dse.page(`(() => { app.workspace.setActiveLeaf(window.__p293B, { focus: true }); return true; })()`);
			await dse.page(edit);
			if (how === 'typing') { await browser.pause(700); await dse.page(edit.replace('Osric', 'Tam')); }
			for (const ms of [50, 300, 1000, 3000]) {
				await browser.pause(ms);
				log[`+${ms}`] = await dse.page(STATE);
			}
			console.log(`P293 <${process.env.P293_RUN ?? ''}> ${name} ${JSON.stringify(log)}`);
			} finally { await dse.page(CLEANUP); }
		});
	}
});
