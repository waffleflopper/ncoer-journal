import { addDays, addMonths, yearFrom } from './dates';
import { stamped, type Entry, type Journal } from './journal';
import type { BlockId } from './ncoer';

type Done = [daysAgo: number, block: BlockId | null, what: string, impact: string, starred?: boolean];

const DONE: Done[] = [
	[
		3,
		'leads',
		'Ran the M4 qualification range for 42 Soldiers as range safety NCO',
		'Qualified 40 of 42 on the first day with zero safety incidents',
		true
	],
	[
		9,
		'develops',
		'Coached 3 Soldiers through the promotion board',
		'All 3 were recommended and 2 pinned SGT within 60 days',
		true
	],
	[16, null, 'Covered staff duty during the holiday block leave weekend', ''],
	[
		24,
		'intellect',
		'Built a shared tracker for weapons maintenance',
		'Cut overdue services from 11 to 1 in six weeks',
		true
	],
	[
		38,
		'achieves',
		'Completed a 100 percent sensitive items inventory ahead of the change of command',
		'Accounted for $2.1M in equipment with no losses'
	],
	[
		47,
		'presence',
		'Led the platoon PT program three mornings a week',
		'Raised the platoon average fitness test score by 31 points'
	],
	[
		72,
		'develops',
		'Taught a 16-hour Combat Lifesaver class',
		'Certified 18 Soldiers and brought the company to 100 percent'
	],
	[80, 'leads', 'Filled in as platoon sergeant for 5 weeks', ''],
	[
		101,
		'achieves',
		'Passed the Organizational Inspection Program with the arms room',
		'Earned a commendable rating, the only one in the battalion',
		true
	],
	[
		128,
		'leads',
		'Took over a squad of 9 and completed initial counseling for all',
		'Every Soldier had written goals within the first 30 days'
	]
];

const TODO: [inDays: number | null, block: BlockId | null, plan: string][] = [
	[5, 'develops', 'Submit two Soldiers for the Basic Leader Course'],
	[19, 'achieves', 'Complete the monthly hand receipt inventory'],
	[null, 'develops', 'Enroll in the next college course']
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
		counseled: { initial: addDays(start, 21), 'month-3': addDays(addMonths(start, 3), -2) }
	};
	const blank = {
		periodId: period.id,
		plan: '',
		what: '',
		impact: '',
		date: null,
		due: null,
		starred: false,
		bullet: null
	};
	const entries: Entry[] = [
		...DONE.map(([ago, block, what, impact, starred = false]) => ({
			...stamped(),
			...blank,
			status: 'done' as const,
			what,
			impact,
			block,
			starred,
			date: addDays(today, -ago)
		})),
		...TODO.map(([inDays, block, plan]) => ({
			...stamped(),
			...blank,
			status: 'todo' as const,
			plan,
			block,
			due: inDays === null ? null : addDays(today, inDays)
		}))
	];
	return {
		version: 1,
		periods: [period],
		entries,
		activePeriodId: period.id,
		reminder: { on: false, weekday: 6, time: '15:00' },
		sample: true
	};
}
