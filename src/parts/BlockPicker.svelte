<script lang="ts">
	import { BLOCKS, blockName, suggestBlock, type BlockId } from '../lib/ncoer';

	let { value = $bindable(), text }: { value: BlockId | null; text: string } = $props();

	const suggestion = $derived(suggestBlock(text));
	const hint = $derived(BLOCKS.find(({ id }) => id === value)?.hint);
</script>

<div class="field" role="group" aria-labelledby="block-label">
	<span class="label" id="block-label">Where does it fit?</span>
	<div class="chips">
		{#each BLOCKS as { id, name } (id)}
			<button
				type="button"
				class={['chip', { suggested: !value && suggestion === id }]}
				aria-pressed={value === id}
				onclick={() => (value = value === id ? null : id)}>{name}</button
			>
		{/each}
	</div>
	<p class="small">
		{#if hint}{hint}.{:else if suggestion}Sounds like {blockName(suggestion)}. Tap to confirm, or sort it later.{:else}Optional.
			These are the Part IV blocks on the form.{/if}
	</p>
</div>

<style>
	.suggested {
		border: 2px dashed var(--amber-ink);
		color: var(--amber-ink);
	}
</style>
