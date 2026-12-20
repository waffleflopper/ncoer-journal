<script lang="ts">
	import { untrack } from 'svelte';
	import { celebrate, draft } from '../lib/device';
	import { blockName, type BlockId } from '../lib/ncoer';
	import { store, type Finished, type Planned } from '../lib/store.svelte';
	import { ui, type OpenSheet } from '../lib/ui.svelte';
	import FinishedFields from '../parts/FinishedFields.svelte';
	import PlannedFields from '../parts/PlannedFields.svelte';
	import Sheet from '../parts/Sheet.svelte';

	let { sheet }: { sheet: Extract<OpenSheet, { kind: 'add' | 'edit' | 'complete' }> } = $props();

	// The sheet edits its own copy. Nothing reaches the journal until Save.
	const initial = untrack(() => {
		const entry = sheet.kind === 'add' ? null : store.entry(sheet.id);
		const block: BlockId | null = sheet.kind === 'add' ? sheet.block : entry!.block;
		const finished: Finished = {
			what: entry ? entry.what || entry.plan : '',
			impact: entry?.impact ?? '',
			date: entry?.date ?? store.today,
			block
		};
		const planned: Planned = { plan: entry?.plan ?? '', due: entry?.due ?? null, block };
		const mode = sheet.kind === 'add' ? sheet.mode : sheet.kind === 'complete' ? 'done' : entry!.status;
		return { entry, finished, planned, mode, ...(sheet.kind === 'add' ? readDraft(block) : {}) };
	});

	function readDraft(block: BlockId | null): { finished?: Finished; planned?: Planned } {
		try {
			const saved = JSON.parse(draft.read() ?? 'null') as { what: string; impact: string; plan: string } | null;
			if (!saved) return {};
			return {
				finished: { what: String(saved.what), impact: String(saved.impact), date: store.today, block },
				planned: { plan: String(saved.plan), due: null, block }
			};
		} catch {
			return {};
		}
	}

	let mode = $state(initial.mode);
	let finished = $state(initial.finished);
	let planned = $state(initial.planned);

	const before = JSON.stringify([initial.finished, initial.planned]);
	const changed = $derived(JSON.stringify([finished, planned]) !== before);
	const ready = $derived(
		mode === 'done' ? finished.what.trim() !== '' && finished.date !== '' : planned.plan.trim() !== ''
	);
	const adding = $derived(sheet.kind === 'add');
	const title = $derived(
		sheet.kind === 'complete'
			? 'Nice work'
			: adding
				? 'Add to your journal'
				: mode === 'done'
					? 'Edit entry'
					: 'Edit to-do'
	);
	let confirming = $state(false);

	// Text typed for a new entry survives a closed sheet, a killed app or a phone call.
	$effect(() => {
		if (!adding) return;
		const { what, impact } = finished;
		const { plan } = planned;
		draft.write(what.trim() || impact.trim() || plan.trim() ? JSON.stringify({ what, impact, plan }) : null);
	});

	// Switching between the two keeps what was typed.
	function choose(next: 'done' | 'todo') {
		if (next === mode) return;
		if (next === 'done') {
			if (!finished.what.trim()) finished.what = planned.plan;
			finished.block ??= planned.block;
		} else {
			if (!planned.plan.trim()) planned.plan = finished.what;
			planned.block ??= finished.block;
		}
		mode = next;
	}

	function close() {
		if (adding) {
			if (draft.read()) ui.say('Saved as a draft. It’ll be there next time you add.');
			ui.close();
		} else if (changed && !confirming) {
			confirming = true;
		} else {
			ui.close();
		}
	}

	function save(event: SubmitEvent) {
		event.preventDefault();
		if (!ready) return;
		if (mode === 'todo') {
			const fields = { ...planned, plan: planned.plan.trim() };
			if (sheet.kind === 'add') store.addTodo(fields);
			else store.change(sheet.id, fields);
			ui.say(adding ? 'Added to your to-dos' : 'Saved');
		} else {
			const fields = { ...finished, what: finished.what.trim(), impact: finished.impact.trim() };
			const where = fields.block ? `Logged under ${blockName(fields.block)}` : 'Logged';
			if (sheet.kind === 'add') {
				store.addDone(fields);
				ui.say(fields.impact ? where : `${where}. Add the impact when you know it.`);
			} else if (sheet.kind === 'complete') {
				const { id } = sheet;
				store.complete(id, fields);
				ui.say(fields.impact ? where : `${where}. Add the impact when you know it.`, {
					name: 'Undo',
					run: () => store.reopen(id)
				});
			} else {
				store.change(sheet.id, fields);
				ui.say('Saved');
			}
			if (sheet.kind !== 'edit') celebrate();
		}
		if (adding) draft.write(null);
		ui.close();
	}

	function remove() {
		if (sheet.kind === 'add') return;
		const { id } = sheet;
		store.remove(id);
		ui.close();
		ui.say('Deleted', { name: 'Undo', run: () => store.restore(id) });
	}

	function reopen() {
		if (sheet.kind === 'add') return;
		store.reopen(sheet.id);
		ui.close();
		ui.say('Moved back to your to-dos');
	}
</script>

<Sheet {title} onclose={close}>
	<form id="entry" onsubmit={save}>
		{#if adding}
			<div class="switch" role="group" aria-label="What are you adding?">
				<button type="button" aria-pressed={mode === 'done'} onclick={() => choose('done')}>Already done</button>
				<button type="button" aria-pressed={mode === 'todo'} onclick={() => choose('todo')}>To do</button>
			</div>
		{/if}
		{#if mode === 'done'}
			<FinishedFields
				bind:value={finished}
				question={sheet.kind === 'complete' ? 'What actually happened?' : 'What did you do?'}
				plan={initial.entry?.plan}
				start={store.period.start}
				thru={store.period.thru}
				today={store.today}
			/>
		{:else}
			<PlannedFields bind:value={planned} today={store.today} />
		{/if}
		{#if sheet.kind === 'edit'}
			<div class="more">
				{#if mode === 'done'}
					<button type="button" class="link" onclick={reopen}>Move back to to-dos</button>
				{/if}
				<button type="button" class="link danger" onclick={remove}>Delete</button>
			</div>
		{/if}
	</form>
	{#snippet footer()}
		{#if confirming}
			<p class="ask" role="alert">You have unsaved changes.</p>
			<div class="two">
				<button type="button" class="btn" onclick={ui.close}>Discard</button>
				<button type="submit" form="entry" class="btn main" disabled={!ready}>Save</button>
			</div>
		{:else}
			<button type="submit" form="entry" class="btn main wide" disabled={!ready}>
				{sheet.kind === 'edit' ? 'Save' : mode === 'todo' ? 'Add to-do' : 'Log it'}
			</button>
		{/if}
	{/snippet}
</Sheet>

<style>
	form {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 22px;
	}
	.switch {
		display: grid;
		grid-template-columns: 1fr 1fr;
		padding: 4px;
		border-radius: 12px;
		background: var(--fill);
	}
	.switch button {
		min-height: 44px;
		border-radius: 9px;
		font: 600 18px/1 var(--head);
		text-align: center;
		color: var(--soft);
	}
	.switch button[aria-pressed='true'] {
		background: var(--ink);
		color: var(--bg);
	}
	.more {
		display: flex;
		justify-content: space-between;
	}
	.ask {
		margin-bottom: 10px;
	}
</style>
