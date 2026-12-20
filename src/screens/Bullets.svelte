<script lang="ts">
	import Copy from '@lucide/svelte/icons/copy';
	import Star from '@lucide/svelte/icons/star';
	import { BLOCKS, bulletFor, bulletTips, type BlockId } from '../lib/ncoer';
	import { store } from '../lib/store.svelte';
	import { ui } from '../lib/ui.svelte';

	const form = $derived(store.period.form);
	const sections = $derived(
		[
			...BLOCKS,
			{ id: null, name: 'Not sorted yet', hint: 'Pick a block for these so they land in the right place' }
		].map((block) => ({
			...block,
			entries: store.done
				.filter((entry) => entry.block === block.id)
				.sort((a, b) => Number(b.starred) - Number(a.starred))
				.map((entry) => {
					const text = bulletFor(entry, form);
					return { entry, text, tip: bulletTips(text, entry, form)[0] };
				})
		}))
	);
	const empty = $derived(sections.filter(({ id, entries }) => id && !entries.length).length);
	const heading = $derived(
		!store.done.length ? 'No bullets yet' : empty ? `${empty} of 6 blocks still empty` : 'Every block has a bullet'
	);

	const anchor = (id: BlockId | null) => `block-${id ?? 'none'}`;
</script>

<header>
	<div class="top">
		<h1>{heading}</h1>
		<button
			type="button"
			class="icon-btn"
			aria-label="Copy bullets"
			disabled={!store.done.length}
			onclick={() => ui.open({ kind: 'copy' })}><Copy size={24} /></button
		>
	</div>
	<ul>
		{#each sections.filter(({ id }) => id) as { id, name, entries } (id)}
			<li>
				<button
					type="button"
					class={{ none: !entries.length }}
					onclick={() => document.getElementById(anchor(id))?.scrollIntoView({ behavior: 'smooth' })}
				>
					<b>{entries.length}</b>{name}
				</button>
			</li>
		{/each}
	</ul>
</header>

<main>
	{#each sections as { id, name, hint, entries } (id)}
		{#if id || entries.length}
			<section id={anchor(id)}>
				<h2>{name}</h2>
				<p class="small">{hint}</p>
				{#each entries as { entry, text, tip } (entry.id)}
					<div class="bullet">
						<button type="button" class="text" onclick={() => ui.open({ kind: 'bullet', id: entry.id })}>
							<span>{text}</span>
							{#if tip}<small>{tip}</small>{/if}
						</button>
						<button
							type="button"
							class={['icon-btn', { on: entry.starred }]}
							aria-label="Star this bullet"
							aria-pressed={entry.starred}
							onclick={() => store.change(entry.id, { starred: !entry.starred })}
						>
							<Star size={22} fill={entry.starred ? 'currentColor' : 'none'} />
						</button>
					</div>
				{:else}
					<button type="button" class="link" onclick={() => ui.open({ kind: 'add', mode: 'done', block: id })}
						>Log something for {name}</button
					>
				{/each}
			</section>
		{/if}
	{/each}
</main>

<style>
	header {
		background: var(--top);
		color: var(--on-top);
		padding: calc(var(--safe-top) + 12px) max(20px, calc(50vw - 280px)) 18px;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-right: -10px;
	}
	h1 {
		font-size: 34px;
	}
	.icon-btn:disabled {
		opacity: 0.4;
	}
	ul {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 8px;
		padding-top: 14px;
	}
	li button {
		width: 100%;
		min-height: 64px;
		padding: 9px 12px;
		border: 1.5px solid transparent;
		border-radius: 10px;
		background: var(--top-fill);
		font: 600 16px/1.2 var(--head);
	}
	li button.none {
		background: none;
		border: 1.5px dashed var(--amber);
	}
	li b {
		display: block;
		font-size: 26px;
		line-height: 1;
	}
	main {
		max-width: 600px;
		margin: 0 auto;
		padding: 0 20px calc(120px + var(--safe-bottom));
	}
	section {
		padding-top: 26px;
		scroll-margin-top: var(--safe-top);
	}
	h2 {
		font-size: 24px;
	}
	.bullet {
		display: flex;
		border-bottom: 1px solid var(--line);
		margin-right: -10px;
	}
	.bullet .icon-btn {
		margin-top: 6px;
		color: var(--soft);
	}
	.bullet .icon-btn.on {
		color: var(--amber-ink);
	}
	.text {
		flex: 1;
		display: grid;
		gap: 4px;
		padding: 13px 6px 13px 0;
	}
	.text > span {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.text small {
		font: 600 15px/1.35 var(--head);
		color: var(--amber-ink);
	}
</style>
