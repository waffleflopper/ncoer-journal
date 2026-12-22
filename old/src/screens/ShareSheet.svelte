<script lang="ts">
	import { formatLong } from '../lib/dates';
	import { copy, isPhoneApp, shareText } from '../lib/device';
	import type { Entry, Recipient } from '../lib/journal';
	import { bulletsAsText } from '../lib/ncoer';
	import { store } from '../lib/store.svelte';
	import { ui } from '../lib/ui.svelte';
	import Sheet from '../parts/Sheet.svelte';

	const ROLES: { id: Recipient; name: string }[] = [
		{ id: 'rater', name: 'Rater' },
		{ id: 'senior', name: 'Senior rater' }
	];

	let to = $state<Recipient[]>(['rater']);
	let withNotes = $state(false);

	const last = $derived(store.period.shares.filter((share) => share.to.some((role) => to.includes(role))).at(-1));
	// New means someone picked above has not been sent it.
	const isNew = ({ id }: Entry) =>
		to.some((role) => !store.period.shares.some((share) => share.to.includes(role) && share.entryIds.includes(id)));
	const groups = $derived([
		{ id: 'all', name: 'Everything', entries: store.ready },
		{ id: 'starred', name: 'Starred', entries: store.ready.filter(({ starred }) => starred) },
		...(last ? [{ id: 'new', name: 'New since last time', entries: store.ready.filter(isNew) }] : [])
	]);
	let picked = $state('all');
	const entries = $derived((groups.find(({ id }) => id === picked) ?? groups[0]!).entries);
	const text = $derived(bulletsAsText(entries, store.period, withNotes));
	const leftOut = $derived(store.done.length - store.ready.length);

	const emails = $derived(to.map((role) => store.period[role].email.trim()));
	const canEmail = $derived(
		to.length > 0 && emails.every((email) => /^[^\s@?&,]+@[^\s@?&,]+\.[^\s@?&,]+$/.test(email))
	);
	const mailto = $derived(
		`mailto:${emails.map(encodeURIComponent).join(',')}?subject=${encodeURIComponent('Draft NCOER bullets')}&body=${encodeURIComponent(text.replaceAll('\n', '\r\n'))}`
	);

	// The app cannot see whether a copied text or an email was really sent, so the NCO says so.
	let sent = $state.raw<{ to: Recipient[]; ids: string[] } | null>(null);
	let copied = $state(false);
	const askIfSent = () => (sent = to.length ? { to: [...to], ids: entries.map(({ id }) => id) } : null);

	async function copyText() {
		try {
			await copy(text);
			copied = true;
			askIfSent();
			if (!sent) ui.say('Copied');
		} catch {
			ui.say('Copying was blocked. Try again.');
		}
	}

	function record() {
		if (!sent) return;
		store.recordShare(sent.to, sent.ids);
		ui.close();
		ui.say('Marked as shared');
	}

	function toggle(role: Recipient) {
		sent = null;
		to = to.includes(role) ? to.filter((other) => other !== role) : [...to, role];
	}

	async function share() {
		try {
			copied = false;
			askIfSent();
			if (await shareText('Draft NCOER bullets', text)) record();
			else sent = null;
		} catch {
			sent = null;
			ui.say('Sharing did not work. Copy the text instead.');
		}
	}
</script>

<Sheet title="Share your bullets" onclose={ui.close}>
	<div class="field" role="group" aria-labelledby="to-label">
		<span class="label" id="to-label">Who is it for?</span>
		<div class="chips">
			{#each ROLES as { id, name } (id)}
				<button type="button" class="chip" aria-pressed={to.includes(id)} onclick={() => toggle(id)}>{name}</button>
			{/each}
		</div>
		{#if last}<p class="small">Last shared {formatLong(last.at.slice(0, 10))}.</p>{/if}
	</div>

	{#each ROLES.filter(({ id }) => to.includes(id)) as { id, name } (id)}
		{@render person(id, name)}
	{/each}
	{#if to.includes('senior')}
		<p class="small">
			Senior raters write sentences about potential, not bullets. These give them the facts to write from.
		</p>
	{/if}

	<div class="field" role="group" aria-labelledby="which-label">
		<span class="label" id="which-label">Which bullets?</span>
		<div class="chips">
			{#each groups as { id, name, entries } (id)}
				<button
					type="button"
					class="chip"
					aria-pressed={picked === id}
					disabled={!entries.length}
					onclick={() => (picked = id)}
				>
					{name} ({entries.length})
				</button>
			{/each}
		</div>
		{#if leftOut}
			<p class="small">
				{leftOut}
				{leftOut === 1 ? 'entry is' : 'entries are'} left out because {leftOut === 1 ? 'it has' : 'they have'} no checked
				bullet.
			</p>
		{/if}
	</div>

	<label class="notes">
		<input type="checkbox" bind:checked={withNotes} />
		<span>Include what I wrote<small>Lets them see the facts behind each bullet</small></span>
	</label>

	<pre aria-label="What they will get">{text}</pre>

	{#snippet footer()}
		{#if sent}
			<p class="ask" role="status">{copied ? 'Copied. Did you send it?' : 'Did you send it?'}</p>
			<div class="two">
				<button type="button" class="btn" onclick={() => (sent = null)}>Not yet</button>
				<button type="button" class="btn main" onclick={record}>Yes, I sent it</button>
			</div>
		{:else}
			<div class={{ two: canEmail || isPhoneApp }}>
				<button
					type="button"
					class={['btn wide', { main: !canEmail && !isPhoneApp }]}
					disabled={!entries.length}
					onclick={copyText}
				>
					Copy
				</button>
				{#if canEmail && entries.length}
					<a class="btn main" href={mailto} onclick={() => ((copied = false), askIfSent())}>Email</a>
				{:else if isPhoneApp}
					<button type="button" class="btn main" disabled={!entries.length || !to.length} onclick={share}>Send</button>
				{/if}
			</div>
			{#if canEmail && isPhoneApp}
				<button type="button" class="link" disabled={!entries.length} onclick={share}>Send another way</button>
			{/if}
		{/if}
	{/snippet}
</Sheet>

{#snippet person(role: Recipient, name: string)}
	<div class="two">
		<div class="field">
			<label for="{role}-name">{name}</label>
			<input
				id="{role}-name"
				value={store.period[role].name}
				placeholder="Rank and name"
				autocomplete="off"
				onchange={(event) =>
					store.setPerson(role, { name: event.currentTarget.value.trim(), email: store.period[role].email })}
			/>
		</div>
		<div class="field">
			<label for="{role}-email">Email</label>
			<input
				id="{role}-email"
				type="email"
				value={store.period[role].email}
				placeholder="Optional"
				autocomplete="off"
				oninput={(event) =>
					store.setPerson(role, { name: store.period[role].name, email: event.currentTarget.value.trim() })}
			/>
		</div>
	</div>
{/snippet}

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
	a.btn {
		text-decoration: none;
	}
	.ask {
		margin-bottom: 10px;
	}
	.notes {
		display: flex;
		align-items: center;
		gap: 14px;
		min-height: 48px;
	}
	.notes input {
		width: 24px;
		height: 24px;
		flex: none;
		accent-color: var(--amber);
	}
	small {
		display: block;
		font-size: 15px;
		color: var(--soft);
	}
</style>
