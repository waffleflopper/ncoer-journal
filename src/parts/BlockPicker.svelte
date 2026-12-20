<script lang="ts">
	import { BLOCKS, blockName, type BlockId } from '../lib/ncoer';

	interface Props {
		value: BlockId | null;
		/** What the AI picked and why. */
		suggested?: { block: BlockId; alsoFits: BlockId | null; why: string } | null;
	}
	let { value = $bindable(), suggested = null }: Props = $props();

	const hint = $derived(BLOCKS.find(({ id }) => id === value)?.hint);
	const GROUPS = [
		{ name: 'Attributes', blocks: BLOCKS.slice(0, 3) },
		{ name: 'Competencies', blocks: BLOCKS.slice(3) }
	];
</script>

<div class="field" role="group" aria-labelledby="block-label">
	<span class="label" id="block-label">Where it goes</span>
	{#each GROUPS as { name, blocks } (name)}
		<p class="small" id="group-{name}">{name}</p>
		<div class="chips" role="group" aria-labelledby="group-{name}">
			{#each blocks as { id, name } (id)}
				<button
					type="button"
					class={['chip', { also: value !== id && (suggested?.alsoFits === id || suggested?.block === id) }]}
					aria-pressed={value === id}
					onclick={() => (value = id)}
				>
					{name}
				</button>
			{/each}
		</div>
	{/each}
	<p class="small why">
		{#if !value}Pick the one it supports best.
		{:else if suggested && value === suggested.block && suggested.why}{suggested.why}
			{#if suggested.alsoFits}It could also go under {blockName(suggested.alsoFits)}.{/if}
		{:else}{hint}.{/if}
	</p>
</div>

<style>
	.chips {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}
	.chip {
		padding: 0 6px;
		text-align: center;
	}
	.also {
		border: 2px dashed var(--amber-ink);
		color: var(--amber-ink);
	}
	.why {
		padding-top: 4px;
	}
</style>
