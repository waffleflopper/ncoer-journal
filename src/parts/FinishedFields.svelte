<script lang="ts">
	import { toPastTense } from '../lib/ncoer';
	import type { Finished } from '../lib/store.svelte';
	import BlockPicker from './BlockPicker.svelte';

	interface Props {
		value: Finished;
		question: string;
		/** The original to-do, offered back once the wording has changed. */
		plan?: string;
		start: string;
		thru: string;
		today: string;
	}
	let { value = $bindable(), question, plan = '', start, thru, today }: Props = $props();

	let impactBox: HTMLTextAreaElement;
	const past = $derived(toPastTense(value.what));
	const outside = $derived(value.date !== '' && (value.date < start || value.date > thru));

	const STARTERS = ['Resulted in', 'Saved', 'Increased', 'Reduced', 'Enabled'];

	function startImpact(words: string) {
		const text = value.impact.trim();
		value.impact = text ? `${text}, ${words.toLowerCase()} ` : `${words} `;
		impactBox.focus();
	}
</script>

<div class="field">
	<label for="what">{question}</label>
	<textarea id="what" bind:value={value.what} placeholder="Ran the M4 range for 42 Soldiers" autocapitalize="sentences"
	></textarea>
	{#if past}
		<button type="button" class="link" onclick={() => (value.what = past)}>Change to “{past.split(/\s/, 1)[0]}”</button>
	{:else if plan && value.what.trim() !== plan}
		<p class="small">Planned: {plan}</p>
	{/if}
</div>

<div class="field">
	<label for="impact">What was the impact?</label>
	<textarea
		id="impact"
		bind:this={impactBox}
		bind:value={value.impact}
		placeholder="Qualified 40 of 42 with zero safety incidents"
		autocapitalize="sentences"
		aria-describedby="impact-help"
	></textarea>
	<div class="starters">
		{#each STARTERS as words (words)}
			<button type="button" class="chip" onclick={() => startImpact(words)}>{words}</button>
		{/each}
	</div>
	<p class="small" id="impact-help">
		Who benefited, and by how much? Not sure yet? Save it, and it stays flagged until you add one.
	</p>
</div>

<div class="field">
	<label for="date">When did it happen?</label>
	<input id="date" type="date" bind:value={value.date} max={today} required />
	{#if outside}<p class="small">This day is outside your rating period.</p>{/if}
</div>

<BlockPicker bind:value={value.block} text="{value.what} {value.impact}" />

<style>
	.starters {
		display: flex;
		gap: 8px;
		margin-inline: -20px;
		padding: 2px 20px;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.starters .chip {
		flex: none;
	}
</style>
