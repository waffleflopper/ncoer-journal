import { isDay } from './dates';
import { BLOCKS, COMPONENTS, FORMS, type BlockId, type ComponentId, type FormId } from './ncoer';
import type { Written } from './writer';

// Every record has a unique id, an updatedAt stamp and a deletedAt mark instead of being erased. That is what a later
// cloud sync needs, and merge() below already combines two copies of a journal the way a sync would.
interface Synced {
	id: string;
	createdAt: string;
	updatedAt: string;
	deletedAt: string | null;
}

export interface Period extends Synced {
	start: string;
	thru: string;
	form: FormId;
	component: ComponentId;
	/** Counseling key to the day it happened. */
	counseled: Record<string, string>;
	rater: Person;
	senior: Person;
	shares: Share[];
}

export interface Person {
	name: string;
	email: string;
}
export type Recipient = 'rater' | 'senior';

/** One time the bullets went out, and which entries were in it. */
export interface Share {
	at: string;
	to: Recipient[];
	entryIds: string[];
}

/** What the AI suggested, waiting for the NCO to check it. `from` is the notes it was written from. */
export interface Draft extends Written {
	from: string;
}

export interface Entry extends Synced {
	periodId: string;
	status: 'todo' | 'done';
	/** What was supposed to be done. Empty when it was logged after the fact. */
	plan: string;
	what: string;
	impact: string;
	date: string | null;
	due: string | null;
	block: BlockId | null;
	starred: boolean;
	draft: Draft | null;
	/** Wording the NCO has checked. Only these are shared. */
	bullet: string | null;
	/** The notes the bullet was checked against, so a later edit to the entry shows up. */
	bulletFrom: string | null;
}

export const notesOf = (entry: Pick<Entry, 'what' | 'impact'>) => `${entry.what}\n${entry.impact}`;

/** Where an entry stands on the way to a bullet. */
export function stageOf(entry: Entry): 'unwritten' | 'draft' | 'changed' | 'ready' {
	if (entry.draft) return 'draft';
	if (entry.bullet === null) return 'unwritten';
	return entry.bulletFrom === notesOf(entry) ? 'ready' : 'changed';
}

export interface Reminder {
	on: boolean;
	/** 1 is Sunday, as Capacitor counts. */
	weekday: number;
	time: string;
}

export interface Journal {
	version: 2;
	periods: Period[];
	entries: Entry[];
	activePeriodId: string;
	reminder: Reminder;
	sample: boolean;
}

export function newId(): string {
	// randomUUID is missing when the app is opened over plain http on a phone during development.
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	bytes[6] = (bytes[6]! & 0x0f) | 0x40;
	bytes[8] = (bytes[8]! & 0x3f) | 0x80;
	const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
	return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

export function stamped(now = new Date()): Synced {
	const at = now.toISOString();
	return { id: newId(), createdAt: at, updatedAt: at, deletedAt: null };
}

type Fields = Record<string, unknown>;
const isObject = (value: unknown): value is Fields =>
	typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string';
const isStamp = (value: unknown) => isText(value) && !Number.isNaN(Date.parse(value));
const oneOf = (list: readonly { id: string }[], value: unknown) => list.some(({ id }) => id === value);
const orNull = (value: unknown, check: (value: unknown) => boolean) => value === null || check(value);

const isSynced = (v: Fields) =>
	isText(v.id) && isStamp(v.createdAt) && isStamp(v.updatedAt) && orNull(v.deletedAt, isStamp);

const isPerson = (v: unknown) => isObject(v) && isText(v.name) && isText(v.email);
const isShare = (v: unknown) =>
	isObject(v) &&
	isStamp(v.at) &&
	Array.isArray(v.to) &&
	v.to.every((to) => to === 'rater' || to === 'senior') &&
	Array.isArray(v.entryIds) &&
	v.entryIds.every(isText);

const isDraft = (v: unknown) =>
	isObject(v) &&
	[v.text, v.why, v.missing, v.from].every(isText) &&
	oneOf(BLOCKS, v.block) &&
	orNull(v.alsoFits, (block) => oneOf(BLOCKS, block));

function isPeriod(v: unknown): v is Period {
	return (
		isObject(v) &&
		isSynced(v) &&
		isDay(v.start) &&
		isDay(v.thru) &&
		v.start < v.thru &&
		oneOf(FORMS, v.form) &&
		oneOf(COMPONENTS, v.component) &&
		isObject(v.counseled) &&
		Object.values(v.counseled).every(isDay) &&
		isPerson(v.rater) &&
		isPerson(v.senior) &&
		Array.isArray(v.shares) &&
		v.shares.every(isShare)
	);
}

function isEntry(v: unknown): v is Entry {
	return (
		isObject(v) &&
		isSynced(v) &&
		isText(v.periodId) &&
		[v.plan, v.what, v.impact].every(isText) &&
		(v.status === 'todo' || (v.status === 'done' && isDay(v.date))) &&
		orNull(v.date, isDay) &&
		orNull(v.due, isDay) &&
		orNull(v.block, (block) => oneOf(BLOCKS, block)) &&
		typeof v.starred === 'boolean' &&
		orNull(v.draft, isDraft) &&
		orNull(v.bullet, isText) &&
		orNull(v.bulletFrom, isText)
	);
}

function isReminder(v: unknown): v is Reminder {
	return (
		isObject(v) &&
		typeof v.on === 'boolean' &&
		Number.isInteger(v.weekday) &&
		Number(v.weekday) >= 1 &&
		Number(v.weekday) <= 7 &&
		isText(v.time) &&
		/^([01]\d|2[0-3]):[0-5]\d$/.test(v.time)
	);
}

export const nobody = (): Person => ({ name: '', email: '' });

/** Version 1 had no AI drafts, raters or shares. */
function upgrade(v: Fields): Fields {
	if (v.version !== 1) return v;
	// A record that is not an object stays as it is, so the checks below still refuse it.
	const each = (records: unknown, add: (record: Fields) => Fields) =>
		(records as unknown[]).map((record) => (isObject(record) ? { ...record, ...add(record) } : record));
	return {
		...v,
		version: 2,
		periods: each(v.periods, () => ({ rater: nobody(), senior: nobody(), shares: [] })),
		entries: each(v.entries, (entry) => ({
			draft: null,
			bulletFrom: isText(entry.bullet) ? `${String(entry.what)}\n${String(entry.impact)}` : null
		}))
	};
}

/** Reads a saved journal or a backup. Throws rather than dropping a record it does not understand. */
export function parseJournal(text: string): Journal {
	let v: unknown;
	try {
		v = JSON.parse(text);
	} catch {
		throw new Error('This file is not an NCOER Journal backup.');
	}
	if (!isObject(v) || !Array.isArray(v.periods) || !Array.isArray(v.entries)) {
		throw new Error('This file is not an NCOER Journal backup.');
	}
	v = upgrade(v);
	if (!isObject(v) || v.version !== 2)
		throw new Error('This backup is from a newer version of the app. Update the app first.');
	const { activePeriodId, reminder, sample } = v;
	const periods = v.periods as unknown[];
	const entries = v.entries as unknown[];
	const known = new Set(periods.filter(isPeriod).map(({ id }) => id));
	if (
		!periods.every(isPeriod) ||
		!entries.every(isEntry) ||
		!entries.every(({ periodId }) => known.has(periodId)) ||
		!periods.some((period) => period.id === activePeriodId && !period.deletedAt) ||
		!isText(activePeriodId) ||
		!isReminder(reminder)
	) {
		throw new Error('Part of this journal is damaged, so it was not opened.');
	}
	return { version: 2, periods, entries, activePeriodId, reminder, sample: sample === true };
}

function newest<T extends Synced>(mine: T[], theirs: T[]): T[] {
	const byId = new Map(mine.map((record) => [record.id, record]));
	for (const record of theirs) {
		const current = byId.get(record.id);
		if (!current || Date.parse(record.updatedAt) > Date.parse(current.updatedAt)) byId.set(record.id, record);
	}
	return [...byId.values()];
}

/** Combines two copies of a journal record by record. The most recently edited copy of each record wins. */
export function merge(mine: Journal, theirs: Journal): Journal {
	const periods = newest(mine.periods, theirs.periods);
	const live = periods.filter((period) => !period.deletedAt);
	const activePeriodId = live.some(({ id }) => id === mine.activePeriodId) ? mine.activePeriodId : live[0]!.id;
	return { ...mine, periods, entries: newest(mine.entries, theirs.entries), activePeriodId };
}

export const byNewest = (a: Entry, b: Entry) =>
	(b.date ?? '').localeCompare(a.date ?? '') || b.createdAt.localeCompare(a.createdAt);

export const byDue = (a: Entry, b: Entry) =>
	(a.due ?? '9999').localeCompare(b.due ?? '9999') || a.createdAt.localeCompare(b.createdAt);
