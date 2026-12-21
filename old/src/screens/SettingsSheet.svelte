<script lang="ts">
	import { untrack } from 'svelte';
	import { formatLong, isDay } from '../lib/dates';
	import { allowReminders, canSaveFiles, isPhoneApp, saveBackup } from '../lib/device';
	import { counselings } from '../lib/ncoer';
	import { store, type PeriodFields } from '../lib/store.svelte';
	import { ui } from '../lib/ui.svelte';
	import PeriodForm from '../parts/PeriodForm.svelte';
	import RestoreButton from '../parts/RestoreButton.svelte';
	import Sheet from '../parts/Sheet.svelte';

	const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

	let value = $state<PeriodFields>(
		untrack(() => {
			const { start, thru, form, component } = store.period;
			return { start, thru, form, component };
		})
	);
	let reminderNote = $state('');
	const sessions = $derived(
		counselings(store.period).map((session) => ({ ...session, met: store.period.counseled[session.key] }))
	);
	const reminder = $derived(store.journal.reminder);

	// Settings save as they change. Dates wait until they make a real period.
	$effect(() => {
		const next = $state.snapshot(value);
		if (!isDay(next.start) || !isDay(next.thru) || next.thru <= next.start) return;
		untrack(() => {
			const { start, thru, form, component } = store.period;
			if (JSON.stringify(next) !== JSON.stringify({ start, thru, form, component })) store.changePeriod(next);
		});
	});

	async function toggleReminders(event: Event & { currentTarget: HTMLInputElement }) {
		const input = event.currentTarget;
		const on = input.checked && (await allowReminders().catch(() => false));
		reminderNote =
			input.checked && !on ? 'Notifications are off for this app. Turn them on in your phone’s settings.' : '';
		input.checked = on;
		store.setReminder({ ...$state.snapshot(reminder), on });
	}

	async function backup() {
		const text = store.backup();
		if (!canSaveFiles) return ui.copy(text, 'Backup copied. Paste it somewhere safe.');
		try {
			await saveBackup(`ncoer-journal-${store.today}.json`, text);
		} catch {
			ui.say('The backup could not be saved.');
		}
	}

	function leaveSample() {
		ui.close();
		store.leaveSample();
	}
</script>

<Sheet title="Settings" onclose={ui.close}>
	<PeriodForm bind:value />

	<section>
		<h3>Counseling</h3>
		<ul>
			{#each sessions as { key, name, due, met } (key)}
				<li>
					<label>
						<input
							type="checkbox"
							checked={Boolean(met)}
							onchange={(event) => store.setCounseled(key, event.currentTarget.checked ? store.today : null)}
						/>
						<span>{name}<small>{met ? `Done ${formatLong(met)}` : `Due by ${formatLong(due)}`}</small></span>
					</label>
				</li>
			{/each}
		</ul>
	</section>

	<section>
		<h3>Reminders</h3>
		{#if isPhoneApp}
			<label>
				<input type="checkbox" checked={reminder.on} onchange={toggleReminders} />
				<span>Remind me<small>A weekly nudge to log what you did, plus to-dos and counseling coming due</small></span>
			</label>
			{#if reminderNote}<p class="small" role="alert">{reminderNote}</p>{/if}
			{#if reminder.on}
				<div class="two">
					<div class="field">
						<label for="weekday">Weekly nudge on</label>
						<select
							id="weekday"
							value={reminder.weekday}
							onchange={(event) =>
								store.setReminder({ ...$state.snapshot(reminder), weekday: Number(event.currentTarget.value) })}
						>
							{#each WEEKDAYS as name, index (name)}<option value={index + 1}>{name}</option>{/each}
						</select>
					</div>
					<div class="field">
						<label for="time">At</label>
						<input
							id="time"
							type="time"
							value={reminder.time}
							onchange={(event) =>
								event.currentTarget.value &&
								store.setReminder({ ...$state.snapshot(reminder), time: event.currentTarget.value })}
						/>
					</div>
				</div>
			{/if}
		{:else}
			<p class="small">Weekly and due-date reminders work in the installed phone app, not in a browser.</p>
		{/if}
	</section>

	<section>
		<h3>Rating periods</h3>
		{#if store.periods.length > 1}
			<div class="periods">
				{#each store.periods as period (period.id)}
					<button
						type="button"
						class="chip"
						aria-pressed={period.id === store.period.id}
						onclick={() => {
							store.switchPeriod(period.id);
							ui.close();
						}}
					>
						{formatLong(period.start)} to {formatLong(period.thru)}
					</button>
				{/each}
			</div>
		{/if}
		<button type="button" class="link" onclick={() => ui.open({ kind: 'next-period' })}>Start the next period</button>
	</section>

	<section>
		<h3>Your data</h3>
		{#if store.journal.sample}
			<p class="small">You’re looking at made-up sample entries.</p>
			<button type="button" class="link" onclick={leaveSample}>Clear them and start my own</button>
		{:else}
			<p class="small">
				Your journal is saved on this {isPhoneApp ? 'phone' : 'browser'} only. There is no account yet, so keep a backup.
				Writing bullets sends those entries to Claude, an AI service. Leave out classified information, CUI and other people’s
				names and personal details.
			</p>
			<div class="row">
				<button type="button" class="link" onclick={backup}>{canSaveFiles ? 'Save a backup' : 'Copy a backup'}</button>
				<RestoreButton label="Add from a backup" />
			</div>
		{/if}
	</section>
</Sheet>

<style>
	section {
		display: grid;
		gap: 4px;
		padding-top: 18px;
		border-top: 1px solid var(--line);
	}
	h3 {
		font-size: 22px;
	}
	li > label,
	section > label {
		display: flex;
		align-items: center;
		gap: 14px;
		min-height: 56px;
	}
	input[type='checkbox'] {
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
	.periods {
		display: grid;
		gap: 8px;
		padding-top: 6px;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 0 24px;
	}
</style>
