<script lang="ts">
	import { store } from '../lib/store.svelte';
	import { ui } from '../lib/ui.svelte';

	let { label }: { label: string } = $props();

	async function restore(event: Event & { currentTarget: HTMLInputElement }) {
		const input = event.currentTarget;
		const file = input.files?.[0];
		if (!file) return;
		try {
			store.restoreBackup(await file.text());
			ui.close();
			ui.say('Backup added to your journal');
		} catch (error) {
			ui.say(error instanceof Error ? error.message : 'That file could not be read.');
		}
		input.value = '';
	}
</script>

<label class="link">{label}<input type="file" accept=".json,application/json" onchange={restore} /></label>

<style>
	label {
		position: relative;
		cursor: pointer;
	}
	label:focus-within {
		outline: 3px solid var(--amber);
	}
	input {
		position: absolute;
		width: 1px;
		height: 1px;
		opacity: 0;
	}
</style>
