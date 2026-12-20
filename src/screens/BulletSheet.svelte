<script lang="ts">
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { onDestroy, untrack } from 'svelte';
	import { notesOf, stageOf } from '../lib/journal';
	import { bulletTips, startBullet } from '../lib/ncoer';
	import { store } from '../lib/store.svelte';
	import { ui } from '../lib/ui.svelte';
	import { MAX_CHANGE } from '../lib/writer';
	import { writing } from '../lib/writing.svelte';
	import BlockPicker from '../parts/BlockPicker.svelte';
	import Sheet from '../parts/Sheet.svelte';

	let { id }: { id: string } = $props();

	const CHANGES = ['Make it shorter', 'Lead with the result', 'Try different wording'];

	const entry = $derived(store.entry(id));
	const form = $derived(store.period.form);
	const stage = $derived(stageOf(entry));
	const others = $derived(store.toCheck.filter((other) => other.id !== id));
	const kept = () => ({ text: entry.draft?.text ?? entry.bullet ?? '', block: entry.draft?.block ?? entry.block });

	// The sheet edits its own copy. Nothing reaches the journal until it is used.
	let before = $state.raw(untrack(kept));
	let text = $state(untrack(() => before.text));
	let block = $state(untrack(() => before.block));
	let change = $state('');
	let byHand = $state(false);
	let confirming = $state(false);

	const shown = $derived(byHand || text !== '' || before.text !== '');
	const changed = $derived(text !== before.text || block !== before.block);
	const tips = $derived(text.trim() ? bulletTips(text, notesOf(entry), form) : []);
	const title = $derived(
		!shown ? 'Write the bullet' : stage === 'draft' ? 'Check this bullet' : byHand ? 'Write the bullet' : 'Your bullet'
	);

	// Leaving the sheet stops a rewrite it started. A batch started from the list keeps going.
	let mine = false;
	// A problem from another bullet would be confusing here.
	if (!writing.left) writing.problem = '';
	onDestroy(() => mine && writing.cancel());

	async function write(wanted = '') {
		mine = true;
		const done = await writing.run([id], wanted && block ? { current: text.trim(), change: wanted, block } : undefined);
		mine = false;
		if (!done) return;
		before = kept();
		({ text, block } = before);
		byHand = false;
		change = '';
	}

	function close() {
		if (changed && shown && !confirming) confirming = true;
		else ui.close();
	}

	// Opening the entry closes this sheet, so ask about unsaved wording first.
	function edit() {
		if (changed && shown) confirming = true;
		else ui.open({ kind: 'edit', id });
	}

	function next(message: string) {
		const following = others[0];
		if (following) ui.open({ kind: 'bullet', id: following.id });
		else ui.close();
		ui.say(message);
	}

	function use() {
		if (!text.trim() || !block) return;
		const checking = stage === 'draft';
		store.useBullet(id, text.trim(), block);
		if (checking) next(others.length ? `Saved. ${others.length} left to check.` : 'Saved. That was the last one.');
		else {
			ui.close();
			ui.say('Bullet saved');
		}
	}

	function discard() {
		store.change(id, { draft: null });
		next('Suggestion removed');
	}
</script>

<Sheet {title} onclose={close}>
	<section class="notes" aria-label="What you wrote">
		<p>{entry.what}</p>
		{#if entry.impact}<p>{entry.impact}</p>{/if}
		<button type="button" class="link" onclick={edit}>
			{entry.impact ? 'Edit what I wrote' : 'Add the impact first'}
		</button>
	</section>

	{#if shown}
		<div class="field">
			<label for="bullet">{form === '9-3' ? 'NCOER wording' : 'NCOER bullet'}</label>
			<textarea id="bullet" bind:value={text} disabled={writing.left > 0}></textarea>
		</div>
		{#if stage === 'changed' || tips.length || entry.draft?.missing}
			<ul>
				{#if stage === 'changed'}<li>You edited the entry after this was written. Make sure it still matches.</li>{/if}
				{#each tips as tip (tip)}<li>{tip}</li>{/each}
				{#if entry.draft?.missing}
					<li>
						To make it stronger: {entry.draft.missing}
						<button type="button" class="link" onclick={edit}>Add it to my entry</button>
					</li>
				{/if}
			</ul>
		{/if}
		<BlockPicker bind:value={block} suggested={entry.draft} />
	{/if}

	<section class="ai">
		{#if writing.left}
			<p role="status">Writing it now. This can take a minute.</p>
			<button type="button" class="link" onclick={writing.cancel}>Stop</button>
		{:else if shown}
			<form
				class="field"
				onsubmit={(event) => {
					event.preventDefault();
					if (change.trim() && text.trim() && block) void write(change.trim());
				}}
			>
				<label for="change">Want it written differently?</label>
				<div class="chips">
					{#each CHANGES as wanted (wanted)}
						<button type="button" class="chip" disabled={!text.trim() || !block} onclick={() => write(wanted)}>
							{wanted}
						</button>
					{/each}
				</div>
				<div class="ask">
					<input
						id="change"
						bind:value={change}
						maxlength={MAX_CHANGE}
						placeholder="Or say what to change"
						enterkeyhint="send"
					/>
					<button class="btn" disabled={!change.trim() || !text.trim() || !block}>Rewrite</button>
				</div>
			</form>
		{:else}
			<button type="button" class="link" onclick={() => ((byHand = true), (text = startBullet(entry, form)))}>
				I’ll write it myself
			</button>
		{/if}
		{#if writing.problem}<p class="problem" role="alert">{writing.problem}</p>{/if}
	</section>

	{#if stage === 'draft' && !writing.left}
		<button type="button" class="link danger" onclick={discard}>Don’t use this suggestion</button>
	{/if}

	{#snippet footer()}
		{#if confirming}
			<p class="unsaved" role="alert">You have unsaved changes.</p>
			<div class="two">
				<button type="button" class="btn" onclick={ui.close}>Discard</button>
				<button type="button" class="btn main" disabled={!text.trim() || !block} onclick={use}>Use it</button>
			</div>
		{:else if shown}
			<button type="button" class="btn main wide" disabled={!text.trim() || !block || writing.left > 0} onclick={use}>
				{stage === 'ready' ? 'Save' : 'Use this bullet'}
			</button>
		{:else}
			<button type="button" class="btn main wide" disabled={writing.left > 0} onclick={() => write()}>
				<Sparkles size={20} aria-hidden="true" />Write it for me
			</button>
		{/if}
	{/snippet}
</Sheet>

<style>
	.notes {
		display: grid;
		gap: 4px;
		padding: 12px 16px 2px;
		border-radius: 10px;
		background: var(--fill);
		font-size: 16px;
	}
	textarea {
		font-size: 19px;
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
	li .link {
		display: flex;
	}
	.ask {
		display: flex;
		gap: 8px;
		padding-top: 4px;
	}
	.ask input {
		flex: 1;
	}
	.chip:disabled {
		opacity: 0.45;
	}
	.problem {
		padding-top: 8px;
		color: var(--red);
	}
	.unsaved {
		margin-bottom: 10px;
	}
</style>
