<script lang="ts">
	import { untrack } from 'svelte';
	import { store, type PeriodFields } from '../lib/store.svelte';
	import { ui } from '../lib/ui.svelte';
	import PeriodForm from '../parts/PeriodForm.svelte';
	import Sheet from '../parts/Sheet.svelte';

	let value = $state<PeriodFields>(
		untrack(() => ({ ...store.nextPeriodDates(), form: store.period.form, component: store.period.component }))
	);
	let bring = $state(true);
	const ready = $derived(value.start !== '' && value.thru > value.start);

	function start() {
		store.startNextPeriod($state.snapshot(value), bring);
		ui.close();
		ui.tab = 'log';
		ui.say('New rating period started');
	}
</script>

<Sheet title="Start the next period" onclose={ui.close}>
	<PeriodForm bind:value followStart />
	{#if store.todos.length}
		<label class="bring"
			><input type="checkbox" bind:checked={bring} /> Bring my {store.todos.length} open to-dos along</label
		>
	{/if}
	<p class="small">The current period stays in Settings with everything in it.</p>
	{#snippet footer()}
		<button type="button" class="btn main wide" disabled={!ready} onclick={start}>Start this period</button>
	{/snippet}
</Sheet>

<style>
	.bring {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 44px;
	}
	.bring input {
		width: 24px;
		height: 24px;
		accent-color: var(--amber);
	}
</style>
