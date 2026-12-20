<script lang="ts">
	import Notebook from '@lucide/svelte/icons/notebook-pen';
	import List from '@lucide/svelte/icons/list-checks';
	import Plus from '@lucide/svelte/icons/plus';
	import { onMount } from 'svelte';
	import { fly } from 'svelte/transition';
	import { onBack } from './lib/device';
	import { store } from './lib/store.svelte';
	import { motion, ui } from './lib/ui.svelte';
	import Bullets from './screens/Bullets.svelte';
	import BulletSheet from './screens/BulletSheet.svelte';
	import ShareSheet from './screens/ShareSheet.svelte';
	import EntrySheet from './screens/EntrySheet.svelte';
	import Log from './screens/Log.svelte';
	import PeriodSheet from './screens/PeriodSheet.svelte';
	import SettingsSheet from './screens/SettingsSheet.svelte';
	import Setup from './screens/Setup.svelte';

	onMount(() => {
		void store.open();
		onBack(() => {
			const dialog = document.querySelector('dialog[open]');
			// The sheet decides what closing means, so unsaved changes still get asked about.
			dialog?.dispatchEvent(new Event('cancel', { cancelable: true }));
			return dialog !== null;
		});
	});

	function show(tab: typeof ui.tab) {
		ui.tab = tab;
		window.scrollTo(0, 0);
	}

	// A popover sits in the top layer, so the message stays visible above an open sheet.
	// iOS 16 has no popovers and shows it as a plain fixed element.
	const popover = (element: HTMLElement) => element.showPopover?.();
</script>

<svelte:document onvisibilitychange={() => !document.hidden && store.refreshDay()} />

{#if store.status === 'setup'}
	<Setup />
{:else if store.status === 'damaged'}
	<main class="damaged">
		<h1>Your journal didn’t open</h1>
		<p>{store.problem} Nothing has been erased or overwritten.</p>
		<button type="button" class="btn" onclick={() => void store.open()}>Try again</button>
		{#if store.damagedText}
			<button type="button" class="btn" onclick={() => ui.copy(store.damagedText, 'Copied')}>
				Copy the saved data
			</button>
		{/if}
	</main>
{:else if store.status === 'ready'}
	{#if store.saveFailed}
		<p class="warning" role="alert">Your last change isn’t saved on this device. Save a backup from Settings.</p>
	{/if}
	{#if ui.tab === 'log'}<Log />{:else}<Bullets />{/if}

	<nav aria-label="Main">
		<div>
			<button type="button" aria-current={ui.tab === 'log' ? 'page' : undefined} onclick={() => show('log')}>
				<Notebook size={24} aria-hidden="true" />Log
			</button>
			<button
				type="button"
				class="add"
				aria-label="Add to your journal"
				onclick={() => ui.open({ kind: 'add', mode: 'done', block: null })}
			>
				<Plus size={30} strokeWidth={2.5} />
			</button>
			<button type="button" aria-current={ui.tab === 'bullets' ? 'page' : undefined} onclick={() => show('bullets')}>
				<List size={24} aria-hidden="true" />Bullets
			</button>
		</div>
	</nav>

	{#if ui.sheet}
		{#key ui.sheet}
			{#if ui.sheet.kind === 'add' || ui.sheet.kind === 'edit' || ui.sheet.kind === 'complete'}
				<EntrySheet sheet={ui.sheet} />
			{:else if ui.sheet.kind === 'bullet'}
				<BulletSheet id={ui.sheet.id} />
			{:else if ui.sheet.kind === 'share'}
				<ShareSheet />
			{:else if ui.sheet.kind === 'next-period'}
				<PeriodSheet />
			{:else}
				<SettingsSheet />
			{/if}
		{/key}
	{/if}
{/if}

{#if ui.toast}
	{#key ui.toast}
		<div class="toast" popover="manual" role="status" {@attach popover} in:fly={{ y: 20, ...motion(180) }}>
			<span>{ui.toast.text}</span>
			{#if ui.toast.action}
				<button
					type="button"
					onclick={() => {
						ui.toast?.action?.run();
						ui.toast = null;
					}}
				>
					{ui.toast.action.name}
				</button>
			{/if}
		</div>
	{/key}
{/if}

<style>
	nav {
		position: fixed;
		inset: auto 0 0 0;
		z-index: 2;
		padding-bottom: var(--safe-bottom);
		background: var(--bg);
		border-top: 1px solid var(--line);
	}
	nav > div {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		max-width: 480px;
		margin: 0 auto;
	}
	nav button {
		display: grid;
		justify-items: center;
		align-content: center;
		gap: 2px;
		min-height: 60px;
		font: 600 15px/1 var(--head);
		color: var(--soft);
	}
	nav button[aria-current] {
		color: var(--ink);
	}
	nav .add {
		width: 64px;
		min-height: 64px;
		margin-top: -18px;
		border-radius: 20px;
		background: var(--amber);
		color: oklch(14.7% 0.004 49);
		box-shadow: 0 0 0 5px var(--bg);
	}
	nav .add:active {
		transform: scale(0.95);
	}
	.toast {
		position: fixed;
		z-index: 3;
		inset: auto 16px calc(92px + var(--safe-bottom)) 16px;
		width: auto;
		max-width: 480px;
		margin: 0 auto;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		min-height: 52px;
		padding: 6px 18px;
		border: 0;
		border-radius: 12px;
		background: var(--ink);
		color: var(--bg);
		font-size: 16px;
	}
	.toast button {
		flex: none;
		min-height: 44px;
		padding: 0 4px;
		font: 700 18px/1 var(--head);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.warning {
		padding: calc(var(--safe-top) + 10px) 20px 10px;
		background: var(--red);
		color: var(--bg);
		font-size: 15px;
	}
	.damaged {
		display: grid;
		gap: 16px;
		max-width: 480px;
		margin: 0 auto;
		padding: calc(var(--safe-top) + 80px) 20px;
	}
	.damaged h1 {
		font-size: 36px;
	}
</style>
