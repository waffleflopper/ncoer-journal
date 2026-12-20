import { describe, expect, it } from 'vitest';
import { addDays, addMonths, daysBetween, dueLabel, isDay, yearFrom } from './dates';
import { merge, nobody, notesOf, parseJournal, stageOf, stamped, type Entry, type Journal } from './journal';
import { bulletTips, bulletsAsText, counselingDue, counselings, startBullet } from './ncoer';
import { strayNumbers } from './numbers';
import { planReminders } from './reminders';
import { sampleJournal } from './sample';
import { readReply } from './writer';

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
	draft: null,
	bullet: null,
	bulletFrom: null,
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
	it('starts one by hand from what and impact', () => {
		const text = startBullet({ what: 'I ran the range for 42 Soldiers.', impact: 'Qualified 40 ' }, '9-2');
		expect(text).toBe('o ran the range for 42 Soldiers; qualified 40');
		expect(startBullet({ what: 'NCOIC of the arms room', impact: '' }, '9-1')).toBe('o NCOIC of the arms room');
		expect(startBullet({ what: 'ran the range', impact: 'qualified 40' }, '9-3')).toBe('Ran the range. Qualified 40.');
	});
	it('finds numbers that are not in the notes, however they are written', () => {
		expect(strayNumbers('o trained 40 of 42 Soldiers', 'trained forty people out of forty-two')).toEqual([]);
		expect(strayNumbers('o saved $2,100 and 3 hours', 'saved 2100 bucks')).toEqual(['3']);
		expect(strayNumbers('o coached two Soldiers', 'coached a couple of guys')).toEqual([]);
		expect(strayNumbers('o coached five Soldiers', 'coached some guys')).toEqual(['5']);
		expect(strayNumbers('o saved 1 hour a week', 'saves us like an hour a week')).toEqual([]);
		expect(strayNumbers('o built a tracker', 'made the tracker')).toEqual([]);
	});
	it('points out made-up numbers and format problems', () => {
		expect(bulletTips('o ran the range for 42 Soldiers', 'ran the range for 42', '9-2')).toEqual([]);
		expect(bulletTips('Ran the range for 50 Soldiers', 'ran the range for 42', '9-2')).toHaveLength(2);
		expect(bulletTips('Ran the range.', 'ran the range', '9-3')).toEqual([]);
		expect(bulletTips(`o ${'ran '.repeat(60)}`, 'ran', '9-1')).toHaveLength(1);
	});
	it('shares by block, with the notes only when asked', () => {
		const journal = sampleJournal(NOW);
		const ready = journal.entries.filter((e) => e.status === 'done' && stageOf(e) === 'ready');
		const text = bulletsAsText(ready, journal.periods[0]!);
		expect(text.indexOf('Intellect')).toBeLessThan(text.indexOf('Achieves'));
		expect(text).not.toContain('spreadsheet');
		expect(bulletsAsText(ready, journal.periods[0]!, true)).toContain('My notes: Made a shared spreadsheet');
	});
	it('has no format problems or made-up numbers in the sample', () => {
		for (const e of sampleJournal(NOW).entries) {
			const text = e.draft?.text ?? e.bullet;
			if (text) expect(bulletTips(text, notesOf(e), '9-2')).toEqual([]);
		}
	});
	it('notices when the entry changed after its bullet was checked', () => {
		const checked = entry({ what: 'Ran the range', bullet: 'o ran the range', bulletFrom: 'Ran the range\n' });
		expect(stageOf(checked)).toBe('ready');
		expect(stageOf({ ...checked, impact: 'Qualified 40' })).toBe('changed');
	});
});

describe('the reply from Claude', () => {
	const note = { what: 'Ran the range', impact: '', block: null };
	const comment = {
		note: 1,
		text: 'ran the  range',
		block: 'leads',
		also_fits: 'leads',
		why: ' It fits. ',
		missing: ''
	};
	it('is tidied and put in the order of the notes', () => {
		const reply = { comments: [{ ...comment, note: 2, block: 'achieves' }, comment] };
		expect(readReply(reply, [note, note], '9-2')).toEqual([
			{ text: 'o ran the range', block: 'leads', alsoFits: null, why: 'It fits.', missing: '' },
			{ text: 'o ran the range', block: 'achieves', alsoFits: 'leads', why: 'It fits.', missing: '' }
		]);
	});
	it('keeps the block the NCO picked and drops a reason written for another', () => {
		expect(readReply({ comments: [comment] }, [{ ...note, block: 'presence' }], '9-2')[0]).toMatchObject({
			block: 'presence',
			alsoFits: 'leads',
			why: ''
		});
	});
	it('is refused when a note was skipped, repeated or put in an unknown block', () => {
		expect(() => readReply({ comments: [comment] }, [note, note], '9-2')).toThrow();
		expect(() => readReply({ comments: [comment, comment] }, [note, note], '9-2')).toThrow();
		expect(() => readReply({ comments: [{ ...comment, block: 'cooking' }] }, [note], '9-2')).toThrow();
		expect(() => readReply('sorry', [note], '9-2')).toThrow();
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
		const full = {
			...stamped(),
			...period,
			form: '9-2' as const,
			counseled: {},
			rater: nobody(),
			senior: nobody(),
			shares: []
		};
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
	it('opens a journal from before AI bullets and keeps its checked wording', () => {
		const journal = sampleJournal(NOW);
		const old = {
			...journal,
			version: 1,
			periods: journal.periods.map(({ rater: _r, senior: _s, shares: _h, ...period }) => period),
			entries: journal.entries.map(({ draft: _d, bulletFrom: _f, ...item }) => item)
		};
		const opened = parseJournal(JSON.stringify(old));
		expect(opened.entries).toEqual(journal.entries.map((item) => ({ ...item, draft: null })));
		expect(opened.periods[0]).toMatchObject({ rater: nobody(), senior: nobody(), shares: [] });
		expect(() => parseJournal(JSON.stringify({ ...old, entries: [null] }))).toThrow(/damaged/);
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
		expect(planned[1]).toMatchObject({ title: 'Due today', body: 'Get two of my Soldiers into BLC' });
		expect(planned.slice(1).every(({ at }) => at! > now)).toBe(true);
	});
	it('plans nothing when reminders are off', () => {
		expect(planReminders({ ...journal, reminder: { ...journal.reminder, on: false } }, now)).toEqual([]);
	});
});
