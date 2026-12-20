<script lang="ts">
	import { addDays, addMonths } from '../lib/dates';
	import type { Planned } from '../lib/store.svelte';
	import BlockPicker from './BlockPicker.svelte';

	let { value = $bindable(), today }: { value: Planned; today: string } = $props();

	const quick = $derived([
		{ name: 'In a week', day: addDays(today, 7) },
		{ name: 'In a month', day: addMonths(today, 1) },
		{ name: 'No date', day: null }
	]);
</script>

<div class="field">
	<label for="plan">What needs to be done?</label>
	<textarea
		id="plan"
		bind:value={value.plan}
		placeholder="Submit two Soldiers for the Basic Leader Course"
		autocapitalize="sentences"
	></textarea>
	<p class="small">When you check it off, you’ll say what happened and what the impact was.</p>
</div>

<div class="field">
	<label for="due">Due</label>
	<div class="chips">
		{#each quick as { name, day } (name)}
			<button type="button" class="chip" aria-pressed={value.due === day} onclick={() => (value.due = day)}
				>{name}</button
			>
		{/each}
	</div>
	<input id="due" type="date" bind:value={() => value.due ?? '', (day) => (value.due = day || null)} />
</div>

<BlockPicker bind:value={value.block} text={value.plan} />
