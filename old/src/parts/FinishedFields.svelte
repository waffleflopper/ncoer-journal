<script lang="ts">
	import { blockName } from '../lib/ncoer';
	import type { Finished } from '../lib/store.svelte';
	import { MAX_NOTE } from '../lib/writer';

	interface Props {
		value: Finished;
		question: string;
		/** The original to-do, shown once the wording has changed. */
		plan?: string;
		start: string;
		thru: string;
		today: string;
	}
	let { value = $bindable(), question, plan = '', start, thru, today }: Props = $props();

	const outside = $derived(value.date !== '' && (value.date < start || value.date > thru));
</script>

<div class="field">
	<label for="what">{question}</label>
	<textarea
		id="what"
		bind:value={value.what}
		maxlength={MAX_NOTE}
		placeholder="Ran the M4 range on Tuesday. 42 people came through."
		autocapitalize="sentences"
		aria-describedby="what-help"></textarea>
	<p class="small" id="what-help">
		{#if plan && value.what.trim() !== plan}Planned: {plan}{:else}Say it like you’d tell a friend. The NCOER wording
			comes later.{/if}
	</p>
</div>

<div class="field">
	<label for="impact">What was the impact?</label>
	<textarea
		id="impact"
		bind:value={value.impact}
		maxlength={MAX_NOTE}
		placeholder="40 of them qualified the first day and nobody got hurt."
		autocapitalize="sentences"
		aria-describedby="impact-help"></textarea>
	<p class="small" id="impact-help">
		What got better, for whom, and by how much? Not sure yet? Save it, and it stays flagged until you add one.
	</p>
</div>

<div class="field">
	<label for="date">When did it happen?</label>
	<input id="date" type="date" bind:value={value.date} max={today} required />
	{#if outside}<p class="small">This day is outside your rating period.</p>{/if}
	{#if value.block}<p class="small">This one goes under {blockName(value.block)}.</p>{/if}
</div>
