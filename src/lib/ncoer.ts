import { addDays, addMonths, daysBetween, formatLong } from './dates';
import type { Entry, Period } from './journal';

// Bullet rules: DA PAM 623-3 (12 Feb 2025), para 3-6 and 3-11. Counseling: AR 623-3 (2025), rater duties.

export const BLOCKS = [
	{ id: 'character', name: 'Character', hint: 'Army Values, empathy, Warrior and Service Ethos, discipline, SHARP' },
	{ id: 'presence', name: 'Presence', hint: 'Military and professional bearing, fitness, confidence, resilience' },
	{
		id: 'intellect',
		name: 'Intellect',
		hint: 'Mental agility, sound judgment, innovation, interpersonal tact, expertise'
	},
	{ id: 'leads', name: 'Leads', hint: 'Leads others, builds trust, extends influence, leads by example, communicates' },
	{ id: 'develops', name: 'Develops', hint: 'Positive environment, self-improvement, developing others, stewardship' },
	{ id: 'achieves', name: 'Achieves', hint: 'Gets results' }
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

const KEYWORDS: Record<BlockId, string> = {
	character:
		'sharp|eo|army values|integrity|volunteer(ed|s)?|ethic(s|al)|discipline|chaplain|respect|memorial|donat(ed|ions?)',
	presence:
		'aft|acft|pt|fitness|ruck|marathon|resilien(ce|t)|bearing|body composition|soldier of the (month|quarter|year)|best squad',
	intellect:
		'sop|plan(ned)?|redesign(ed)?|analy[sz](ed|is)|streamlin(ed|e)|automat(ed|e)|tracker|process|solution|innovat(ed|ion|ive)|wrote|identified',
	leads:
		'led|lead|supervis(ed|e)|squad leader|platoon sergeant|acting|ncoic|convoy|brief(ed)?|coordinat(ed|e)|directed|in charge',
	develops:
		'train(ed|ing)?|mentor(ed|ing)?|coach(ed|ing)?|taught|teach|class(es)?|counsel(ed|ing)?|certif(y|ied)|promot(ed|ion)|blc|alc|slc|college|degree|course|study',
	achieves:
		'complet(ed|e)|exceed(ed)?|inventor(y|ies|ied)|maint(enance|ained)|readiness|qualif(y|ied|ication)|range|accountab(le|ility)|layout|property|audit'
};

/** The block whose vocabulary the text uses most, or null when nothing matches. */
export function suggestBlock(text: string): BlockId | null {
	let best: BlockId | null = null;
	let most = 0;
	for (const { id } of BLOCKS) {
		const hits = text.match(new RegExp(`\\b(${KEYWORDS[id]})\\b`, 'gi'))?.length ?? 0;
		if (hits > most) [best, most] = [id, hits];
	}
	return best;
}

const IRREGULAR: Record<string, string> = {
	run: 'ran',
	lead: 'led',
	teach: 'taught',
	write: 'wrote',
	build: 'built',
	give: 'gave',
	take: 'took',
	get: 'got',
	make: 'made',
	do: 'did',
	hold: 'held',
	keep: 'kept',
	win: 'won',
	find: 'found',
	set: 'set',
	go: 'went',
	send: 'sent',
	meet: 'met',
	bring: 'brought',
	drive: 'drove',
	begin: 'began',
	speak: 'spoke',
	rewrite: 'rewrote',
	submit: 'submitted',
	plan: 'planned',
	prep: 'prepped',
	brief: 'briefed',
	oversee: 'oversaw',
	put: 'put',
	cut: 'cut',
	pay: 'paid'
};
const REGULAR = new Set(
	(
		'attend assist award assess certify clean coach complete conduct coordinate counsel create develop direct draft earn ' +
		'enroll establish execute finish fix graduate help host implement improve inspect instruct inventory issue maintain ' +
		'manage mentor organize pass perform prepare present process qualify receive recover reduce register renew repair ' +
		'replace resolve review schedule secure start supervise support test track train turn update validate volunteer'
	).split(' ')
);

/** "Run the range" becomes "Ran the range". Null when the first word is not a present-tense verb we know. */
export function toPastTense(text: string): string | null {
	const [, verb, rest] = /^\s*([A-Za-z]+)([\s\S]*)$/.exec(text) ?? [];
	if (!verb) return null;
	const base = verb.toLowerCase();
	let past = Object.hasOwn(IRREGULAR, base) ? IRREGULAR[base] : undefined;
	if (!past && REGULAR.has(base)) {
		past = base.endsWith('e') ? `${base}d` : /[^aeiou]y$/.test(base) ? `${base.slice(0, -1)}ied` : `${base}ed`;
	}
	if (!past || past === base) return null;
	return (verb[0] === verb[0]!.toUpperCase() ? past[0]!.toUpperCase() + past.slice(1) : past) + rest;
}

const tidy = (text: string) =>
	text
		.trim()
		.replace(/\s+/g, ' ')
		.replace(/[.;,]+$/, '')
		.replace(/^(I|we)\s+(?=[a-z])/i, '');
// Leaves acronyms such as NCOIC and names such as M4 alone.
const lowerFirst = (text: string) => (/^[A-Z]([a-z]|\s)/.test(text) ? text[0]!.toLowerCase() + text.slice(1) : text);
const upperFirst = (text: string) => (text ? text[0]!.toUpperCase() + text.slice(1) : text);

/** SGT through MSG forms take bullets. The SGM/CSM form takes narrative sentences. */
export function draftBullet(entry: Pick<Entry, 'what' | 'impact'>, form: FormId): string {
	const parts = [tidy(entry.what), tidy(entry.impact)].filter(Boolean);
	if (form === '9-3') return parts.map((part) => `${upperFirst(part)}.`).join(' ');
	return `o ${parts.map(lowerFirst).join('; ')}`;
}

export const bulletFor = (entry: Entry, form: FormId) => entry.bullet ?? draftBullet(entry, form);

// The form's real line length depends on its font, so this is a prompt to check, not a hard limit.
const LONG_BULLET = 200;

export function bulletTips(text: string, entry: Entry, form: FormId): string[] {
	const body = text.replace(/^o\s+/, '');
	const tips: string[] = [];
	if (!entry.impact.trim() && entry.bullet === null) tips.push('No impact yet. Say what changed because of it.');
	const past = toPastTense(body);
	if (past) tips.push(`Use past tense. Try “${past.split(/\s/, 1)[0]}”.`);
	if (form !== '9-3') {
		if (!/^o\s/.test(text)) tips.push('Start the bullet with a small “o”.');
		if (text.length > LONG_BULLET)
			tips.push('Probably over two lines on the form. One line is best, two is the limit.');
	}
	if (!/\d/.test(body)) tips.push('No number yet. How many, how much or how fast makes it stronger.');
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

export function bulletsAsText(entries: Entry[], period: Period): string {
	const sections = [
		...BLOCKS.map(({ id, name }) => ({ id: id as BlockId | null, name })),
		{ id: null, name: 'Not sorted yet' }
	]
		.map(({ id, name }) => ({
			name,
			lines: entries.filter((e) => e.block === id).map((e) => bulletFor(e, period.form))
		}))
		.filter(({ lines }) => lines.length);
	const title = `NCOER ${formatLong(period.start)} to ${formatLong(period.thru)}`;
	return [title, ...sections.map(({ name, lines }) => `${name}\n${lines.join('\n\n')}`)].join('\n\n');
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
