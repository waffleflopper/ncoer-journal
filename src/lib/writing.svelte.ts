import { askForBullets } from './ask';
import { notesOf } from './journal';
import type { BlockId } from './ncoer';
import { store } from './store.svelte';
import { BATCH } from './writer';

interface Rework {
	/** The wording on screen, which may have edits that were not used yet. */
	current: string;
	change: string;
	block: BlockId;
}

class Writing {
	left = $state(0);
	problem = $state('');
	private stop = new AbortController();

	/** Asks for a few entries at a time and keeps each group as it arrives. True when all of them were written. */
	async run(ids: string[], rework?: Rework): Promise<boolean> {
		if (this.left || !ids.length) return false;
		const { signal } = (this.stop = new AbortController());
		const { form } = store.period;
		this.problem = '';
		this.left = ids.length;
		try {
			for (let at = 0; at < ids.length; at += BATCH) {
				const entries = ids.slice(at, at + BATCH).flatMap((id) => store.find(id) ?? []);
				if (!entries.length) continue;
				const asked = entries.map((entry) => ({ id: entry.id, from: notesOf(entry) }));
				const written = await askForBullets(
					form,
					entries.map(({ what, impact, block }) => ({
						what,
						impact,
						block: rework?.block ?? block,
						...(rework && { rework: { current: rework.current, change: rework.change } })
					})),
					signal
				);
				if (signal.aborted) return false;
				written.forEach((bullet, index) => store.receive(asked[index]!.id, { ...bullet, from: asked[index]!.from }));
				this.left = Math.max(0, ids.length - at - BATCH);
			}
			return true;
		} catch (error) {
			if (!signal.aborted) this.problem = error instanceof Error ? error.message : 'That didn’t work. Try again.';
			return false;
		} finally {
			if (this.stop.signal === signal) this.left = 0;
		}
	}

	cancel = () => {
		this.stop.abort();
		this.left = 0;
	};
}

export const writing = new Writing();
