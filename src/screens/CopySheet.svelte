<script lang="ts">
	import { isPhoneApp, shareText } from '../lib/device';
	import { bulletsAsText } from '../lib/ncoer';
	import { store } from '../lib/store.svelte';
	import { ui } from '../lib/ui.svelte';
	import Sheet from '../parts/Sheet.svelte';

	const starred = $derived(store.done.filter((entry) => entry.starred));
	// svelte-ignore state_referenced_locally
	let onlyStarred = $state(starred.length > 0);
	const text = $derived(bulletsAsText(onlyStarred ? starred : store.done, store.period));

	async function share() {
		try {
			await shareText('NCOER bullets', text);
			ui.close();
		} catch {
			ui.say('Sharing did not work. Copy the text instead.');
		}
	}
</script>

<Sheet title="Take your bullets with you" onclose={ui.close}>
	<div class="chips">
		<button
			type="button"
			class="chip"
			aria-pressed={onlyStarred}
			disabled={!starred.length}
			onclick={() => (onlyStarred = true)}>Starred ({starred.length})</button
		>
		<button type="button" class="chip" aria-pressed={!onlyStarred} onclick={() => (onlyStarred = false)}
			>Everything ({store.done.length})</button
		>
	</div>
	<pre>{text}</pre>
	{#snippet footer()}
		<div class={{ two: isPhoneApp }}>
			{#if isPhoneApp}<button type="button" class="btn" onclick={share}>Share</button>{/if}
			<button
				type="button"
				class="btn main wide"
				onclick={async () => {
					await ui.copy(text, 'Copied. Paste it into your support form.');
					ui.close();
				}}>Copy</button
			>
		</div>
	{/snippet}
</Sheet>

<style>
	pre {
		margin: 0;
		padding: 16px;
		border-radius: 10px;
		background: var(--fill);
		font: 400 16px/1.5 var(--body);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.chip:disabled {
		opacity: 0.45;
	}
</style>
