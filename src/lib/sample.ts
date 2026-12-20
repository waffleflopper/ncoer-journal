import { addDays, addMonths, yearFrom } from './dates';
import { nobody, notesOf, stamped, type Entry, type Journal } from './journal';
import type { BlockId } from './ncoer';
import type { Written } from './writer';

interface Done {
	ago: number;
	what: string;
	impact: string;
	starred?: boolean;
	/** A bullet the NCO has checked. */
	bullet?: { text: string; block: BlockId };
	/** One the AI just suggested. */
	draft?: Written;
}

const DONE: Done[] = [
	{
		ago: 3,
		what: 'Ran the M4 range on Tuesday as the safety. We had 42 people come through.',
		impact: '40 of them qualified the first day and nobody got hurt.',
		starred: true,
		draft: {
			text: 'o served as range safety for 42 Soldiers on the M4 range; 40 qualified the first day with no injuries',
			block: 'leads',
			alsoFits: 'achieves',
			why: 'You were responsible for other people’s safety and got them through to standard.',
			missing: 'What is the usual first-day qualification rate for your unit?'
		}
	},
	{
		ago: 9,
		what: 'Helped 3 of my guys get ready for the promotion board. Did mock boards with them after work.',
		impact: 'All 3 got recommended and 2 already pinned sergeant.',
		starred: true,
		draft: {
			text: 'o ran mock boards after duty hours for 3 Soldiers; all 3 were recommended for promotion and 2 pinned SGT',
			block: 'develops',
			alsoFits: 'leads',
			why: 'You spent your own time getting Soldiers ready for the next rank.',
			missing: ''
		}
	},
	{ ago: 16, what: 'Took staff duty over the holiday weekend so a guy with a new baby could be home', impact: '' },
	{
		ago: 24,
		what: 'Made a shared spreadsheet so we can see which weapons are due for service',
		impact: 'We went from 11 overdue to 1 in about six weeks',
		starred: true,
		bullet: {
			text: 'o built a shared weapons service tracker; cut overdue services from 11 to 1 in six weeks',
			block: 'intellect'
		}
	},
	{
		ago: 38,
		what: 'Counted every sensitive item in the company before the new commander took over',
		impact: 'Everything was there, about $2.1 million worth'
	},
	{
		ago: 47,
		what: 'Been running PT for the platoon three mornings a week',
		impact: 'Our average fitness test score went up 31 points',
		bullet: {
			text: 'o led platoon PT three mornings a week; raised the average fitness test score by 31 points',
			block: 'leads'
		}
	},
	{
		ago: 72,
		what: 'Taught a 16 hour combat lifesaver class',
		impact: '18 people got certified and now the whole company is covered',
		bullet: {
			text: 'o taught a 16-hour Combat Lifesaver class; certified 18 Soldiers and brought the whole company to standard',
			block: 'develops'
		}
	},
	{ ago: 80, what: 'Filled in as platoon sergeant for 5 weeks while ours was at school', impact: '' },
	{
		ago: 101,
		what: 'Got the arms room through the big inspection',
		impact: 'We got a commendable, the only one in the battalion',
		starred: true,
		bullet: {
			text: 'o prepared the arms room for inspection; earned the only commendable rating in the battalion',
			block: 'achieves'
		}
	}
];

const TODO: [inDays: number | null, plan: string][] = [
	[5, 'Get two of my Soldiers into BLC'],
	[19, 'Do the monthly hand receipt inventory'],
	[null, 'Sign up for my next college class']
];

/** A made-up journal about four and a half months into a one-year rating period. */
export function sampleJournal(today: string): Journal {
	const start = addDays(today, -138);
	const period = {
		...stamped(),
		start,
		thru: yearFrom(start),
		form: '9-2' as const,
		component: 'active' as const,
		rater: { name: 'SFC Example', email: '' },
		senior: nobody(),
		shares: [],
		counseled: { initial: addDays(start, 21), 'month-3': addDays(addMonths(start, 3), -2) }
	};
	const blank = {
		periodId: period.id,
		plan: '',
		what: '',
		impact: '',
		date: null,
		due: null,
		block: null,
		starred: false,
		draft: null,
		bullet: null,
		bulletFrom: null
	};
	const entries: Entry[] = [
		...DONE.map(({ ago, what, impact, starred = false, bullet, draft }) => {
			const from = notesOf({ what, impact });
			return {
				...stamped(),
				...blank,
				status: 'done' as const,
				what,
				impact,
				starred,
				date: addDays(today, -ago),
				...(bullet && { bullet: bullet.text, block: bullet.block, bulletFrom: from }),
				...(draft && { draft: { ...draft, from } })
			};
		}),
		...TODO.map(([inDays, plan]) => ({
			...stamped(),
			...blank,
			status: 'todo' as const,
			plan,
			due: inDays === null ? null : addDays(today, inDays)
		}))
	];
	return {
		version: 2,
		periods: [period],
		entries,
		activePeriodId: period.id,
		reminder: { on: false, weekday: 6, time: '15:00' },
		sample: true
	};
}
