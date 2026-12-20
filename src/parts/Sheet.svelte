<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { onMount, type Snippet } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fly } from 'svelte/transition';

	interface Props {
		title: string;
		onclose: () => void;
		children: Snippet;
		footer?: Snippet;
	}
	let { title, onclose, children, footer }: Props = $props();

	let dialog: HTMLDialogElement;
	let keyboard = $state(0);
	let pulled = $state(0);
	let pullFrom: number | null = null;
	const slide = { y: 500, duration: prefersReducedMotion.current ? 0 : 240 };

	onMount(() => {
		const opener = document.activeElement;
		dialog.showModal();
		// The on-screen keyboard covers the bottom of a fixed element in iOS web views, so lift the sheet above it.
		const view = window.visualViewport;
		const measure = () => (keyboard = view ? Math.max(0, window.innerHeight - view.height - view.offsetTop) : 0);
		view?.addEventListener('resize', measure);
		view?.addEventListener('scroll', measure);
		measure();
		return () => {
			view?.removeEventListener('resize', measure);
			view?.removeEventListener('scroll', measure);
			if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
		};
	});

	function pull(event: PointerEvent) {
		if ((event.target as Element).closest('button')) return;
		pullFrom = event.clientY;
		(event.currentTarget as Element).setPointerCapture(event.pointerId);
	}
	function release() {
		if (pulled > 90) onclose();
		else pulled = 0;
		pullFrom = null;
	}
</script>

<dialog
	bind:this={dialog}
	aria-labelledby="sheet-title"
	class={{ pulling: pulled > 0 }}
	style:--keyboard="{keyboard}px"
	style:--pulled="{pulled}px"
	oncancel={(event) => {
		event.preventDefault();
		onclose();
	}}
	onclick={(event) => event.target === dialog && onclose()}
	transition:fly={slide}
>
	<div class="panel">
		<!-- Pulling down is a shortcut. The Close button does the same thing. -->
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<header
			onpointerdown={pull}
			onpointermove={(event) => pullFrom !== null && (pulled = Math.max(0, event.clientY - pullFrom))}
			onpointerup={release}
			onpointercancel={release}
		>
			<h2 id="sheet-title">{title}</h2>
			<button type="button" class="icon-btn" aria-label="Close" onclick={onclose}><X size={24} /></button>
		</header>
		<div class="body">{@render children()}</div>
		{#if footer}<footer>{@render footer()}</footer>{/if}
	</div>
</dialog>

<style>
	dialog {
		position: fixed;
		inset: auto 0 var(--keyboard) 0;
		width: 100%;
		max-width: 560px;
		max-height: none;
		margin: 0 auto;
		padding: 0;
		border: 0;
		background: none;
		color: var(--ink);
		overflow: visible;
	}
	dialog::backdrop {
		background: rgb(0 0 0 / 0.55);
		animation: dim 0.24s;
	}
	@keyframes dim {
		from {
			opacity: 0;
		}
	}
	.panel {
		display: flex;
		flex-direction: column;
		max-height: calc(100dvh - var(--keyboard) - var(--safe-top) - 20px);
		background: var(--bg);
		border-radius: 18px 18px 0 0;
		transform: translateY(var(--pulled));
		transition: transform 0.2s;
	}
	.pulling .panel {
		transition: none;
	}
	header {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 18px 8px 6px 20px;
		touch-action: none;
	}
	header::before {
		content: '';
		position: absolute;
		top: 8px;
		left: 50%;
		width: 36px;
		height: 4px;
		margin-left: -18px;
		border-radius: 2px;
		background: var(--edge);
	}
	h2 {
		font-size: 26px;
	}
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 22px;
		padding: 8px 20px 24px;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	footer {
		padding: 12px 20px calc(12px + var(--safe-bottom));
		border-top: 1px solid var(--line);
	}
</style>
