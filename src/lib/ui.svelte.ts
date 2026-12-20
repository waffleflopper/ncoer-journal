import { prefersReducedMotion } from 'svelte/motion';
import { copy } from './device';
import type { BlockId } from './ncoer';

export type OpenSheet =
	| { kind: 'add'; mode: 'done' | 'todo'; block: BlockId | null }
	| { kind: 'edit'; id: string }
	| { kind: 'complete'; id: string }
	| { kind: 'bullet'; id: string }
	| { kind: 'share' }
	| { kind: 'settings' }
	| { kind: 'next-period' };

interface Toast {
	text: string;
	action?: { name: string; run: () => void };
}

class Ui {
	sheet = $state<OpenSheet | null>(null);
	tab = $state<'log' | 'bullets'>('log');
	toast = $state.raw<Toast | null>(null);
	private timer: ReturnType<typeof setTimeout> | undefined;

	open(sheet: OpenSheet) {
		this.sheet = sheet;
	}
	close = () => {
		this.sheet = null;
	};

	say(text: string, action?: Toast['action']) {
		clearTimeout(this.timer);
		this.toast = { text, action };
		this.timer = setTimeout(() => (this.toast = null), action ? 7000 : 3500);
	}

	async copy(text: string, done: string) {
		try {
			await copy(text);
			this.say(done);
		} catch {
			this.say('Copying was blocked. Try again.');
		}
	}
}

export const ui = new Ui();
export const motion = (duration: number) => ({ duration: prefersReducedMotion.current ? 0 : duration });
