// GH #274 / GH #339: Obsidian's "Automatically update internal links" setting, and what a finished compendium migration may
// say about links because of it. The migration window, its report note and its closing Notice all take their wording from here.
import type { App } from 'obsidian';

/** Obsidian's "Automatically update internal links" setting as read: true or false, or null when it cannot be read. */
export type LinksSetting = boolean | null;

/** GH #274: Obsidian's "Automatically update internal links" setting (Files and links), which decides
 *  whether moving a file rewrites the links to it without asking. A boolean from `getConfig` is the setting
 *  (false: Obsidian asks). Not in Obsidian's public API, so anything else (no getConfig, one that throws, a
 *  value that is not a boolean) is null, and callers then state neither value. */
export function linksUpdateAutomatically(app: App): LinksSetting {
	const vault = app.vault as unknown as { getConfig?: (key: string) => unknown };
	if (typeof vault.getConfig !== 'function') return null;
	try {
		const value = vault.getConfig('alwaysUpdateLinks');
		return typeof value === 'boolean' ? value : null;
	} catch {
		return null;
	}
}

/** The caveat about links after files moved, or null when the setting was on: Obsidian then updated them all. With the
 *  setting off, Obsidian updated a link only when the user said to; with the setting unreadable, the text covers both
 *  values without claiming either. */
export function linksCaveat(links: LinksSetting): string | null {
	if (links === true) return null;
	const when = links === false
		? '"Automatically update internal links" was off when the move started, so where another note links to a moved ' +
			'file, Obsidian updated those links only if you told it to'
		: 'Where another note links to a moved file, Obsidian updated those links if "Automatically update internal ' +
			'links" was on, or if it was off and you told it to';
	return `${when}; a link it did not update may no longer work.`;
}

/** GH #339: the report note's paragraph about links, or null when no file moved. */
export function linksReportText(moved: number, links: LinksSetting): string | null {
	if (moved === 0) return null;
	const caveat = linksCaveat(links);
	return caveat === null
		? 'Obsidian updated the links in your notes.'
		: `${caveat} To fix such a link, delete it, type \`[[\` and pick the note from Obsidian's suggestions.`;
}

/** GH #339: the closing Notice's short sentence about links, with a leading space, or '' when no file moved. */
export function linksNoticeText(moved: number, links: LinksSetting): string {
	if (moved === 0) return '';
	return linksCaveat(links) === null
		? ' Links in your notes were updated by Obsidian.'
		: ' Obsidian may not have updated every link in your notes.';
}
