// fork-only diagnostics, never for upstream
import '../../driver/dse';
import { ev } from '../../driver/page';
import * as fixed from '../../driver/sync';
import * as old from '../../driver/syncOld';
export function run(n: number): void {
	const d = n % 2 === 0 ? fixed : old;
	const name = n % 2 === 0 ? 'fixed' : 'old';
	describe(`diag ${n}`, () => {
		for (const part of [1, 2, 3]) it(`[DIAG-F${n}x${part}] ${name}`, async () => {
			for (let i = 0; i < 4; i++) {
				const trash = i % 2 === 0 ? 'local' : 'none';
				let err = '';
				try {
					if (part === 2) await ev(`(() => { Object.defineProperty(app.vault, 'configTs', { configurable: true, get: () => 0, set() {} }); return true; })()`); // every save is followed by a reload
					await d.startSyncTest({ trash });
				} catch (e) {
					err = String(e).slice(0, 300);
				}
				console.log(`DIAG@@ fix ${JSON.stringify({ name, n, forced: part > 1, i, trash, err })}`);
			}
		});
	});
}
