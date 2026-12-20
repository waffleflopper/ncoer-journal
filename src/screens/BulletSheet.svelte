<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import { untrack } from 'svelte';
	import { bulletFor, bulletTips, draftBullet } from '../lib/ncoer';
	import { store } from '../lib/store.svelte';
	import { ui } from '../lib/ui.svelte';
	import Sheet from '../parts/Sheet.svelte';

	let { id }: { id: string } = $props();

	const entry = $derived(store.entry(id));
	const form = $derived(store.period.form);
	const drafted = $derived(draftBullet(entry, form));
	const saved = untrack(() => bulletFor(entry, form));
	let text = $state(saved);
	let confirming = $state(false);
	const tips = $derived(
		bulletTips(text, text === drafted ? { ...entry, bullet: null } : { ...entry, bullet: text }, form)
	);

	function close() {
		if (text !== saved && !confirming) confirming = true;
		else ui.close();
	}

	function save() {
		const wording = text.trim();
		store.change(id, { bullet: !wording || wording === drafted ? null : wording });
		ui.close();
		ui.say('Saved');
	}
</script>

<Sheet title="Polish the bullet" onclose={close}>
	<div class="field">
		<label for="bullet">How it will read</label>
		<textarea id="bullet" bind:value={text}></textarea>
		<p class="small">{text.length} characters</p>
	</div>
	<ul>
		{#each tips as tip (tip)}
			<li>{tip}</li>
		{:else}
			<li class="good">
				<Check size={20} aria-hidden="true" /> It has an impact and a number. Read it once more for past tense.
			</li>
		{/each}
	</ul>
	<div class="more">
		<button type="button" class="link" onclick={() => ui.copy(text, 'Bullet copied')}>Copy</button>
		{#if text !== drafted}
			<button type="button" class="link" onclick={() => (text = drafted)}>Start over from my entry</button>
		{/if}
		<button type="button" class="link" onclick={() => ui.open({ kind: 'edit', id })}>Open the entry</button>
	</div>
	{#snippet footer()}
		{#if confirming}
			<p class="ask" role="alert">You have unsaved changes.</p>
			<div class="two">
				<button type="button" class="btn" onclick={ui.close}>Discard</button>
				<button type="button" class="btn main" onclick={save}>Save</button>
			</div>
		{:else}
			<button type="button" class="btn main wide" onclick={save}>Save</button>
		{/if}
	{/snippet}
</Sheet>

<style>
	textarea {
		min-height: 130px;
	}
	ul {
		display: grid;
		gap: 8px;
	}
	li {
		padding: 11px 14px;
		border-radius: 10px;
		background: var(--amber-wash);
		font-size: 16px;
	}
	li.good {
		display: flex;
		align-items: center;
		gap: 10px;
		background: var(--fill);
	}
	.more {
		display: flex;
		flex-wrap: wrap;
		gap: 0 24px;
	}
	.ask {
		margin-bottom: 10px;
	}
</style>
