import { addDays, today, yearFrom } from './dates';
import { readSaved, scheduleReminders, writeSaved } from './device';
import {
	byDue,
	byNewest,
	merge,
	nobody,
	notesOf,
	parseJournal,
	stageOf,
	stamped,
	type Draft,
	type Entry,
	type Journal,
	type Period,
	type Person,
	type Recipient,
	type Reminder
} from './journal';
import type { BlockId, ComponentId, FormId } from './ncoer';
import { planReminders } from './reminders';
import { sampleJournal } from './sample';

export interface Finished {
	what: string;
	impact: string;
	date: string;
	block: BlockId | null;
}
export interface Planned {
	plan: string;
	due: string | null;
	block: BlockId | null;
}
export interface PeriodFields {
	start: string;
	thru: string;
	form: FormId;
	component: ComponentId;
}

class Store {
	status = $state<'loading' | 'damaged' | 'setup' | 'ready'>('loading');
	problem = $state('');
	saveFailed = $state(false);
	today = $state(today());
	private data = $state<Journal | null>(null);
	private raw: string | null = null;
	private writing: Promise<void> = Promise.resolve();

	journal = $derived.by(() => {
		if (!this.data) throw new Error('The journal is not open yet.');
		return this.data;
	});
	periods = $derived(
		(this.data?.periods ?? []).filter((p) => !p.deletedAt).sort((a, b) => b.start.localeCompare(a.start))
	);
	period = $derived.by(() => this.periods.find(({ id }) => id === this.journal.activePeriodId)!);
	private entries = $derived((this.data?.entries ?? []).filter((e) => !e.deletedAt && e.periodId === this.period.id));
	todos = $derived(this.entries.filter(({ status }) => status === 'todo').sort(byDue));
	done = $derived(this.entries.filter(({ status }) => status === 'done').sort(byNewest));
	toWrite = $derived(this.done.filter((entry) => ['unwritten', 'changed'].includes(stageOf(entry))));
	toCheck = $derived(this.done.filter((entry) => stageOf(entry) === 'draft'));
	ready = $derived(this.done.filter((entry) => stageOf(entry) === 'ready'));

	async open() {
		try {
			this.raw = await readSaved();
			if (this.raw === null) {
				this.status = 'setup';
				return;
			}
			this.data = parseJournal(this.raw);
			this.status = 'ready';
		} catch (error) {
			// Never fall through to setup here: saving a new journal would overwrite the one that failed to open.
			this.problem = error instanceof Error ? error.message : 'Your journal could not be opened.';
			this.status = 'damaged';
		}
	}

	get damagedText() {
		return this.raw ?? '';
	}

	start(fields: PeriodFields) {
		const period: Period = {
			...stamped(),
			...fields,
			counseled: {},
			rater: nobody(),
			senior: nobody(),
			shares: []
		};
		this.data = {
			version: 2,
			periods: [period],
			entries: [],
			activePeriodId: period.id,
			reminder: { on: false, weekday: 6, time: '15:00' },
			sample: false
		};
		this.status = 'ready';
		this.save();
	}

	startSample() {
		this.data = sampleJournal(this.today);
		this.status = 'ready';
		this.save();
	}

	/** Only sample entries are ever thrown away. */
	leaveSample() {
		if (!this.journal.sample) return;
		this.data = null;
		this.status = 'setup';
	}

	addDone(fields: Finished): string {
		return this.add({ status: 'done', plan: '', due: null, ...fields });
	}

	addTodo(fields: Planned): string {
		return this.add({ status: 'todo', what: '', impact: '', date: null, ...fields });
	}

	private add(
		fields: Omit<Entry, keyof ReturnType<typeof stamped> | 'periodId' | 'starred' | 'draft' | 'bullet' | 'bulletFrom'>
	): string {
		const entry: Entry = {
			...stamped(),
			periodId: this.period.id,
			starred: false,
			draft: null,
			bullet: null,
			bulletFrom: null,
			...fields
		};
		this.journal.entries.push(entry);
		this.save();
		return entry.id;
	}

	entry(id: string): Entry {
		return this.journal.entries.find((entry) => entry.id === id)!;
	}

	change(id: string, fields: Partial<Omit<Entry, 'id' | 'createdAt' | 'updatedAt'>>) {
		const entry = this.entry(id);
		const before = notesOf(entry);
		Object.assign(entry, fields, { updatedAt: new Date().toISOString() });
		// A suggestion written from the old notes may now say something untrue.
		if (notesOf(entry) !== before) entry.draft = null;
		this.save();
	}

	find = (id: string) => this.data?.entries.find((entry) => entry.id === id && !entry.deletedAt);

	/** Keeps an AI suggestion, unless the entry was edited or deleted while the AI was writing. */
	receive(id: string, draft: Draft) {
		const entry = this.find(id);
		if (entry && notesOf(entry) === draft.from) this.change(id, { draft });
	}

	useBullet(id: string, bullet: string, block: BlockId) {
		this.change(id, { bullet, block, bulletFrom: notesOf(this.entry(id)), draft: null });
	}

	complete(id: string, fields: Finished) {
		this.change(id, { ...fields, status: 'done' });
	}

	reopen(id: string) {
		const { plan, what } = this.entry(id);
		this.change(id, { status: 'todo', plan: plan || what, date: null });
	}

	remove(id: string) {
		this.change(id, { deletedAt: new Date().toISOString() });
	}

	restore(id: string) {
		this.change(id, { deletedAt: null });
	}

	changePeriod(fields: Partial<Omit<Period, 'id' | 'createdAt' | 'updatedAt'>>) {
		Object.assign(this.period, fields, { updatedAt: new Date().toISOString() });
		this.save();
	}

	setCounseled(key: string, day: string | null) {
		const counseled = { ...this.period.counseled };
		if (day) counseled[key] = day;
		else delete counseled[key];
		this.changePeriod({ counseled });
	}

	setPerson(role: Recipient, person: Person) {
		this.changePeriod({ [role]: person });
	}

	recordShare(to: Recipient[], entryIds: string[]) {
		this.changePeriod({ shares: [...this.period.shares, { at: new Date().toISOString(), to, entryIds }] });
	}

	switchPeriod(id: string) {
		this.journal.activePeriodId = id;
		this.save();
	}

	nextPeriodDates() {
		const start = addDays(this.period.thru, 1);
		return { start, thru: yearFrom(start) };
	}

	startNextPeriod(fields: PeriodFields, bringTodos: boolean) {
		const { rater, senior } = $state.snapshot(this.period);
		const period: Period = { ...stamped(), ...fields, counseled: {}, rater, senior, shares: [] };
		const open = this.todos;
		this.journal.periods.push(period);
		if (bringTodos) for (const { id } of open) this.change(id, { periodId: period.id });
		this.journal.activePeriodId = period.id;
		this.save();
	}

	setReminder(reminder: Reminder) {
		this.journal.reminder = reminder;
		this.save();
	}

	backup = () => JSON.stringify(this.journal, null, 2);

	/** Adds a backup to this journal, or opens it when there is no journal yet. */
	restoreBackup(text: string) {
		const incoming = parseJournal(text);
		this.data = this.data && !this.data.sample ? merge($state.snapshot(this.data), incoming) : incoming;
		this.status = 'ready';
		this.save();
	}

	/** A phone app can stay open for days, so the date is read again each time it comes to the front. */
	refreshDay() {
		this.today = today();
	}

	private save() {
		const text = JSON.stringify(this.journal);
		const reminders = planReminders($state.snapshot(this.journal));
		// Writes run one at a time so an older copy can never land on top of a newer one.
		this.writing = this.writing.then(async () => {
			try {
				await writeSaved(text);
				this.saveFailed = false;
			} catch {
				this.saveFailed = true;
			}
			await scheduleReminders(reminders).catch(() => undefined);
		});
	}
}

export const store = new Store();
