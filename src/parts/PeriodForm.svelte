<script lang="ts">
	import { daysBetween, isDay, yearFrom } from '../lib/dates';
	import { COMPONENTS, FORMS } from '../lib/ncoer';
	import type { PeriodFields } from '../lib/store.svelte';

	let { value = $bindable(), followStart = false }: { value: PeriodFields; followStart?: boolean } = $props();

	// A new period fills in a one-year thru date until the user picks their own.
	// svelte-ignore state_referenced_locally
	let following = $state(followStart);
	const days = $derived(isDay(value.start) && isDay(value.thru) ? daysBetween(value.start, value.thru) + 1 : null);

	function setStart(start: string) {
		value.start = start;
		if (following && isDay(start)) value.thru = yearFrom(start);
	}
</script>

<div class="field">
	<div class="two">
		<div class="field">
			<label for="start">Start date</label>
			<input id="start" type="date" bind:value={() => value.start, setStart} required />
		</div>
		<div class="field">
			<label for="thru">Thru date</label>
			<input
				id="thru"
				type="date"
				bind:value={
					() => value.thru,
					(thru) => {
						following = false;
						value.thru = thru;
					}
				}
				required
			/>
		</div>
	</div>
	<p class="small" aria-live="polite">
		{#if days === null}Pick both dates.{:else if days < 2}The thru date has to come after the start date.{:else}{days} days{following
				? '. Filled in as one year. Change it if yours is different.'
				: ''}{/if}
	</p>
</div>

<div class="field" role="group" aria-labelledby="form-label">
	<span class="label" id="form-label">Your grade</span>
	<div class="chips">
		{#each FORMS as { id, name } (id)}
			<button type="button" class="chip" aria-pressed={value.form === id} onclick={() => (value.form = id)}
				>{name}</button
			>
		{/each}
	</div>
	<p class="small">
		{FORMS.find(({ id }) => id === value.form)?.form}, {value.form === '9-3'
			? 'written in sentences'
			: 'written in bullets'}.
	</p>
</div>

<div class="field" role="group" aria-labelledby="component-label">
	<span class="label" id="component-label">Component</span>
	<div class="chips">
		{#each COMPONENTS as { id, name } (id)}
			<button type="button" class="chip" aria-pressed={value.component === id} onclick={() => (value.component = id)}
				>{name}</button
			>
		{/each}
	</div>
	<p class="small">
		Sets how often counseling is due: {value.component === 'active' ? 'quarterly' : 'every six months'}.
	</p>
</div>
