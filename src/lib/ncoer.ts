import { addDays, addMonths, daysBetween, formatLong } from './dates';
import type { Entry, Period } from './journal';
import { strayNumbers } from './numbers';

// Bullet rules: DA PAM 623-3 (12 Feb 2025), para 3-6 and 3-11. Counseling: AR 623-3 (2025), rater duties.

/** `hint` is for the screen. `meaning` is what the AI sorts by. */
export const BLOCKS = [
	{
		id: 'character',
		name: 'Character',
		hint: 'Army Values, empathy, Warrior and Service Ethos, discipline, SHARP',
		meaning:
			'Who the NCO is: loyalty, duty, respect, selfless service, honor, integrity, personal courage, empathy for others, self-discipline, support for SHARP and equal opportunity, volunteering.'
	},
	{
		id: 'presence',
		name: 'Presence',
		hint: 'Military and professional bearing, fitness, confidence, resilience',
		meaning:
			"The impression the NCO makes: bearing, the NCO's own fitness, calm and confidence under pressure, bouncing back."
	},
	{
		id: 'intellect',
		name: 'Intellect',
		hint: 'Mental agility, sound judgment, innovation, interpersonal tact, expertise',
		meaning:
			'How the NCO thinks: solving problems, sound judgment, adapting to change, new ideas and better ways to do things, tact, technical or tactical expertise.'
	},
	{
		id: 'leads',
		name: 'Leads',
		hint: 'Leads others, builds trust, extends influence, leads by example, communicates',
		meaning:
			'Directing and motivating people toward a goal, influencing people outside the chain of command, building trust, leading by example, communicating clearly.'
	},
	{
		id: 'develops',
		name: 'Develops',
		hint: 'Positive environment, self-improvement, developing others, stewardship',
		meaning:
			"Making people and the unit better over time: teaching, coaching, counseling, mentoring, team building, a healthy work environment, the NCO's own schooling and education."
	},
	{
		id: 'achieves',
		name: 'Achieves',
		hint: 'Gets results',
		meaning:
			'Getting the mission done on time and to standard: measurable results, inspections, inventories, readiness, priorities.'
	}
] as const;
export type BlockId = (typeof BLOCKS)[number]['id'];
export const blockName = (id: BlockId) => BLOCKS.find((block) => block.id === id)!.name;

export const FORMS = [
	{ id: '9-1', name: 'SGT', form: 'DA Form 2166-9-1' },
	{ id: '9-2', name: 'SSG to MSG', form: 'DA Form 2166-9-2' },
	{ id: '9-3', name: 'SGM / CSM', form: 'DA Form 2166-9-3' }
] as const;
export type FormId = (typeof FORMS)[number]['id'];

export const COMPONENTS = [
	{ id: 'active', name: 'Active / AGR' },
	{ id: 'reserve', name: 'Guard / Reserve' }
] as const;
export type ComponentId = (typeof COMPONENTS)[number]['id'];

const tidy = (text: string) =>
	text
		.trim()
		.replace(/\s+/g, ' ')
		.replace(/[.;,]+$/, '')
		.replace(/^(I|we)\s+(?=[a-z])/i, '');
// Leaves acronyms such as NCOIC and names such as M4 alone.
const lowerFirst = (text: string) => (/^[A-Z]([a-z]|\s)/.test(text) ? text[0]!.toLowerCase() + text.slice(1) : text);
const upperFirst = (text: string) => (text ? text[0]!.toUpperCase() + text.slice(1) : text);

/** A starting point for writing one by hand. SGT through MSG forms take bullets. The SGM/CSM form takes sentences. */
export function startBullet(entry: Pick<Entry, 'what' | 'impact'>, form: FormId): string {
	const parts = [tidy(entry.what), tidy(entry.impact)].filter(Boolean);
	if (form === '9-3') return parts.map((part) => `${upperFirst(part)}.`).join(' ');
	return `o ${parts.map(lowerFirst).join('; ')}`;
}

// The form's real line length depends on its font, so this is a prompt to check, not a hard limit.
const LONG_BULLET = 200;

/** Things to look at before using a bullet. `notes` is what the NCO typed. */
export function bulletTips(text: string, notes: string, form: FormId): string[] {
	const tips = strayNumbers(text, notes).map((number) => `Check “${number}”. It isn’t in what you wrote.`);
	if (form === '9-3') {
		if (/^o\s/.test(text)) tips.push('The SGM and CSM form uses sentences, so leave off the “o”.');
	} else {
		if (!/^o\s/.test(text)) tips.push('Start the bullet with a small “o”.');
		if (text.length > LONG_BULLET)
			tips.push('Probably over two lines on the form. One line is best, two is the limit.');
	}
	return tips;
}

export interface Counseling {
	key: string;
	name: string;
	due: string;
}

/** Initial counseling within 30 days, then quarterly for Active and AGR or semiannually for Guard and Reserve. */
export function counselings(period: Pick<Period, 'start' | 'thru' | 'component'>): Counseling[] {
	const step = period.component === 'active' ? 3 : 6;
	const list: Counseling[] = [{ key: 'initial', name: 'Initial counseling', due: addDays(period.start, 30) }];
	for (let month = step; addMonths(period.start, month) < period.thru; month += step) {
		list.push({ key: `month-${month}`, name: `${month}-month counseling`, due: addMonths(period.start, month) });
	}
	return list.filter(({ due }) => due <= period.thru);
}

/** The next counseling to show on the log: the earliest one not done that is due within two weeks or late. */
export function counselingDue(period: Period, now: string): Counseling | null {
	const next = counselings(period).find(({ key }) => !period.counseled[key]);
	return next && daysBetween(now, next.due) <= 14 ? next : null;
}

/** The message a rater gets. Only bullets the NCO has checked belong in `entries`. */
export function bulletsAsText(entries: Entry[], period: Period, withNotes = false): string {
	const sections = BLOCKS.map(({ id, name }) => ({
		name,
		lines: entries
			.filter((entry) => entry.block === id)
			.map((entry) => {
				const notes = [entry.what, entry.impact].map(tidy).filter(Boolean).map(upperFirst).join('. ');
				return withNotes ? `${entry.bullet}\n   My notes: ${notes}.` : entry.bullet;
			})
	})).filter(({ lines }) => lines.length);
	const title = `Draft NCOER bullets, ${formatLong(period.start)} to ${formatLong(period.thru)}`;
	const form = FORMS.find(({ id }) => id === period.form)!.form;
	return [`${title}\n${form}, Part IV`, ...sections.map(({ name, lines }) => `${name}\n${lines.join('\n\n')}`)].join(
		'\n\n'
	);
}

/** Talking points for a counseling session: everything finished after the previous one. */
export function accomplishmentsSince(entries: Entry[], since: string): string {
	return entries
		.filter((entry) => entry.date !== null && entry.date >= since)
		.map(
			(entry) =>
				`${formatLong(entry.date!)}: ${tidy(entry.what)}${entry.impact.trim() ? `. Impact: ${tidy(entry.impact)}` : ''}`
		)
		.join('\n');
}
