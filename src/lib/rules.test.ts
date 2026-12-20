import { describe, expect, it } from 'vitest';
import { addDays, addMonths, daysBetween, dueLabel, isDay, yearFrom } from './dates';
import { merge, parseJournal, stamped, type Entry, type Journal } from './journal';
import { bulletTips, bulletsAsText, counselingDue, counselings, draftBullet, suggestBlock, toPastTense } from './ncoer';
import { planReminders } from './reminders';
import { sampleJournal } from './sample';

const NOW = '2026-12-20';
const entry = (fields: Partial<Entry>): Entry => ({
	...stamped(),
	periodId: 'p',
	status: 'done',
	plan: '',
	what: '',
	impact: '',
	date: NOW,
	due: null,
	block: null,
	starred: false,
	bullet: null,
	...fields
});

describe('dates', () => {
	it('runs a year from start through the day before', () => {
		expect(yearFrom('2026-11-01')).toBe('2027-10-31');
		expect(yearFrom('2028-02-29')).toBe('2029-02-27');
	});
	it('keeps month ends and daylight-saving days intact', () => {
		expect(addMonths('2026-11-30', 3)).toBe('2027-02-28');
		expect(addDays('2026-10-31', 2)).toBe('2026-11-02');
		expect(daysBetween('2026-03-01', '2026-04-01')).toBe(31);
	});
	it('rejects days that do not exist', () => {
		expect(isDay('2026-02-30')).toBe(false);
		expect(isDay('')).toBe(false);
	});
	it('says when a to-do is due', () => {
		expect(dueLabel('2026-12-19', NOW)).toBe('Due yesterday');
		expect(dueLabel('2026-12-10', NOW)).toBe('10 days overdue');
		expect(dueLabel('2026-12-23', NOW)).toBe('Due Wednesday');
		expect(dueLabel('2027-01-09', NOW)).toBe('Due Jan 9');
	});
});

describe('bullets', () => {
	it('drafts what and impact as one lowercase bullet', () => {
		const text = draftBullet({ what: 'I ran the range for 42 Soldiers.', impact: 'Qualified 40 ' }, '9-2');
		expect(text).toBe('o ran the range for 42 Soldiers; qualified 40');
	});
	it('keeps acronyms and leaves out a missing impact', () => {
		expect(draftBullet({ what: 'NCOIC of the arms room', impact: '' }, '9-1')).toBe('o NCOIC of the arms room');
	});
	it('writes sentences for the SGM and CSM form', () => {
		expect(draftBullet({ what: 'ran the range', impact: 'qualified 40' }, '9-3')).toBe('Ran the range. Qualified 40.');
	});
	it('offers past tense only for verbs it knows', () => {
		expect(toPastTense('Run the range')).toBe('Ran the range');
		expect(toPastTense('certify 4 drivers')).toBe('certified 4 drivers');
		expect(toPastTense('deploy to JRTC')).toBeNull();
		expect(toPastTense('Set up the TOC')).toBeNull();
		expect(toPastTense('constructor')).toBeNull();
	});
	it('points out a missing impact, tense and number', () => {
		const item = entry({ what: 'Run the range' });
		expect(bulletTips(draftBullet(item, '9-2'), item, '9-2')).toHaveLength(3);
		const good = entry({ what: 'Ran the range', impact: 'Qualified 40 of 42' });
		expect(bulletTips(draftBullet(good, '9-2'), good, '9-2')).toEqual([]);
	});
	it('suggests a block from the wording', () => {
		expect(suggestBlock('Mentored two Soldiers for BLC')).toBe('develops');
		expect(suggestBlock('Ate lunch')).toBeNull();
	});
	it('groups the report by block and includes unsorted entries', () => {
		const journal = sampleJournal(NOW);
		const text = bulletsAsText(
			journal.entries.filter((e) => e.status === 'done'),
			journal.periods[0]!
		);
		expect(text.indexOf('Presence')).toBeLessThan(text.indexOf('Achieves'));
		expect(text).toContain('Not sorted yet\no covered staff duty');
	});
});

describe('counseling', () => {
	const period = { start: '2026-11-01', thru: '2027-10-31', component: 'active' as const };
	it('is due at 30 days, then quarterly, or every six months for Guard and Reserve', () => {
		expect(counselings(period).map(({ due }) => due)).toEqual(['2026-12-01', '2027-02-01', '2027-05-01', '2027-08-01']);
		expect(counselings({ ...period, component: 'reserve' }).map(({ due }) => due)).toEqual([
			'2026-12-01',
			'2027-05-01'
		]);
	});
	it('surfaces the earliest open session once it is close or late', () => {
		const full = { ...stamped(), ...period, form: '9-2' as const, counseled: {} };
		expect(counselingDue(full, '2026-11-10')).toBeNull();
		expect(counselingDue(full, '2026-12-20')?.key).toBe('initial');
		expect(counselingDue({ ...full, counseled: { initial: '2026-11-20' } }, '2026-12-20')).toBeNull();
	});
});

describe('saved journals', () => {
	it('round-trips a backup', () => {
		const journal = sampleJournal(NOW);
		expect(parseJournal(JSON.stringify(journal))).toEqual(journal);
	});
	it('refuses a damaged record instead of dropping it', () => {
		const journal = sampleJournal(NOW);
		journal.entries[0]!.date = 'yesterday';
		expect(() => parseJournal(JSON.stringify(journal))).toThrow(/damaged/);
		expect(() => parseJournal('hello')).toThrow(/not an NCOER Journal backup/);
	});
	it('merges two copies by the latest edit, deletions included', () => {
		const mine = sampleJournal(NOW);
		const theirs: Journal = structuredClone(mine);
		const later = new Date(Date.now() + 1000).toISOString();
		Object.assign(theirs.entries[0]!, { what: 'Edited elsewhere', updatedAt: later });
		Object.assign(mine.entries[1]!, { deletedAt: later, updatedAt: later });
		theirs.entries.push(entry({ periodId: mine.periods[0]!.id, what: 'New elsewhere' }));
		const merged = merge(mine, theirs);
		expect(merged.entries[0]!.what).toBe('Edited elsewhere');
		expect(merged.entries[1]!.deletedAt).toBe(later);
		expect(merged.entries).toHaveLength(mine.entries.length + 1);
	});
});

describe('reminders', () => {
	const journal = { ...sampleJournal(NOW), sample: false, reminder: { on: true, weekday: 6, time: '15:30' } };
	const now = new Date(`${NOW}T12:00:00`);
	it('plans the weekly nudge, dated to-dos and upcoming counseling in order', () => {
		const planned = planReminders(journal, now);
		expect(planned[0]!.weekly).toEqual({ weekday: 6, hour: 15, minute: 30 });
		expect(planned.map(({ id }) => id)).toEqual(planned.map((_, index) => index + 1));
		expect(planned[1]).toMatchObject({ title: 'Due today', body: 'Submit two Soldiers for the Basic Leader Course' });
		expect(planned.slice(1).every(({ at }) => at! > now)).toBe(true);
	});
	it('plans nothing when reminders are off', () => {
		expect(planReminders({ ...journal, reminder: { ...journal.reminder, on: false } }, now)).toEqual([]);
	});
});
