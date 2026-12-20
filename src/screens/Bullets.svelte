<script lang="ts">
	import Share from '@lucide/svelte/icons/share';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Star from '@lucide/svelte/icons/star';
	import { stageOf } from '../lib/journal';
	import { BLOCKS, type BlockId } from '../lib/ncoer';
	import { store } from '../lib/store.svelte';
	import { ui } from '../lib/ui.svelte';
	import { writing } from '../lib/writing.svelte';

	const count = (n: number, one = 'bullet', many = 'bullets') => `${n} ${n === 1 ? one : many}`;

	const written = $derived(
		store.done
			.filter((entry) => stageOf(entry) !== 'unwritten')
			.map((entry) => ({
				entry,
				stage: stageOf(entry),
				text: entry.draft?.text ?? entry.bullet,
				block: entry.draft?.block ?? entry.block
			}))
			.sort((a, b) => Number(b.entry.starred) - Number(a.entry.starred))
	);
	const sections = $derived(
		BLOCKS.map((block) => ({ ...block, bullets: written.filter((bullet) => bullet.block === block.id) }))
	);
	const unwritten = $derived(store.done.filter((entry) => stageOf(entry) === 'unwritten'));
	const empty = $derived(sections.filter(({ bullets }) => !bullets.length).length);
	const heading = $derived(
		!written.length ? 'No bullets yet' : empty ? `${empty} of 6 blocks still empty` : 'Every block has a bullet'
	);
	const anchor = (id: BlockId) => `block-${id}`;
</script>

<header>
	<div class="top">
		<h1>{heading}</h1>
		<button
			type="button"
			class="icon-btn"
			aria-label="Share bullets"
			disabled={!store.ready.length}
			onclick={() => ui.open({ kind: 'share' })}
		>
			<Share size={24} />
		</button>
	</div>
	<ul>
		{#each sections as { id, name, bullets } (id)}
			<li>
				<button
					type="button"
					class={{ none: !bullets.length }}
					onclick={() => document.getElementById(anchor(id))?.scrollIntoView({ behavior: 'smooth' })}
				>
					<b>{bullets.length}</b>{name}
				</button>
			</li>
		{/each}
	</ul>
</header>

<main>
	{#if writing.left}
		<section class="notice">
			<h2 role="status">Writing {count(writing.left)}</h2>
			<p>This can take a minute. You can keep using the app.</p>
			<button type="button" class="link" onclick={writing.cancel}>Stop</button>
		</section>
	{:else if store.toCheck.length}
		<section class="notice">
			<h2>{count(store.toCheck.length)} to check</h2>
			<p>Make sure each one is true before your rater sees it.</p>
			<button type="button" class="btn main wide" onclick={() => ui.open({ kind: 'bullet', id: store.toCheck[0]!.id })}>
				Check {store.toCheck.length === 1 ? 'it' : 'them'}
			</button>
		</section>
	{/if}
	{#if writing.problem && !ui.sheet}<p class="problem" role="alert">{writing.problem}</p>{/if}

	{#if !store.done.length}
		<section class="start">
			<h2>Log something first</h2>
			<p>Write what you did in plain words. Then come back here and AI will turn it into a bullet.</p>
			<button type="button" class="btn main" onclick={() => ui.open({ kind: 'add', mode: 'done', block: null })}>
				Log something I did
			</button>
		</section>
	{/if}

	{#if store.toWrite.length && !writing.left}
		<section class="write">
			<button
				type="button"
				class={['btn wide', { main: !store.toCheck.length }]}
				onclick={() => void writing.run(store.toWrite.map(({ id }) => id))}
			>
				<Sparkles size={20} aria-hidden="true" />Write {count(store.toWrite.length)}
			</button>
			<p class="small">
				Sends what you wrote in {count(store.toWrite.length, 'entry', 'entries')} to Claude, an AI service.
			</p>
		</section>
	{/if}

	{#if unwritten.length}
		<section>
			<h2>Not written yet</h2>
			{#each unwritten as entry (entry.id)}
				<button type="button" class="text row" onclick={() => ui.open({ kind: 'bullet', id: entry.id })}>
					<span>{entry.what}</span>
					{#if !entry.impact}<small>No impact yet</small>{/if}
				</button>
			{/each}
		</section>
	{/if}

	{#if store.done.length}
		{#each sections as { id, name, hint, bullets } (id)}
			<section id={anchor(id)}>
				<h2>{name}</h2>
				<p class="small">{hint}</p>
				{#each bullets as { entry, stage, text } (entry.id)}
					<div class="bullet">
						<button type="button" class="text" onclick={() => ui.open({ kind: 'bullet', id: entry.id })}>
							<span>{text}</span>
							{#if stage === 'draft'}<small>Check this one</small>
							{:else if stage === 'changed'}<small>You edited the entry after this was written</small>{/if}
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
					<button type="button" class="link" onclick={() => ui.open({ kind: 'add', mode: 'done', block: id })}>
						Log something for {name}
					</button>
				{/each}
			</section>
		{/each}
	{/if}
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
	.notice {
		margin: 0 -20px;
		padding: 16px 20px;
		background: var(--amber-wash);
	}
	.notice .btn {
		margin-top: 12px;
	}
	.start {
		display: grid;
		gap: 12px;
	}
	.write .small {
		padding-top: 8px;
	}
	.problem {
		padding-top: 16px;
		color: var(--red);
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
	.row {
		width: 100%;
		border-bottom: 1px solid var(--line);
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
