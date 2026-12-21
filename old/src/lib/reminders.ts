import { addDays, dueLabel } from './dates';
import type { Journal } from './journal';
import { counselings } from './ncoer';

export interface PlannedReminder {
	id: number;
	title: string;
	body: string;
	/** A single moment, or every week when weekly is set. */
	at?: Date;
	weekly?: { weekday: number; hour: number; minute: number };
}

const WEEKLY_ID = 1;
// iOS keeps at most 64 scheduled notifications per app.
const MOST_DATED = 60;

const morningOf = (day: string) => new Date(`${day}T08:00:00`);

/** Every notification the journal currently calls for. Rebuilt from scratch after each change. */
export function planReminders(journal: Journal, now = new Date()): PlannedReminder[] {
	if (!journal.reminder.on || journal.sample) return [];
	const period = journal.periods.find(({ id }) => id === journal.activePeriodId)!;
	const [hour = 0, minute = 0] = journal.reminder.time.split(':').map(Number);

	const todos = journal.entries
		.filter((entry) => entry.status === 'todo' && entry.due && !entry.deletedAt && entry.periodId === period.id)
		.map((entry) => ({ title: dueLabel(entry.due!, entry.due!), body: entry.plan, at: morningOf(entry.due!) }));
	const sessions = counselings(period)
		.filter(({ key }) => !period.counseled[key])
		.map(({ name, due }) => ({
			title: `${name} due in a week`,
			body: 'Open your journal for what you have done since the last one.',
			at: morningOf(addDays(due, -7))
		}));
	const dated = [...todos, ...sessions]
		.filter(({ at }) => at > now)
		.sort((a, b) => a.at.getTime() - b.at.getTime())
		.slice(0, MOST_DATED)
		.map((reminder, index) => ({ id: WEEKLY_ID + 1 + index, ...reminder }));

	return [
		{
			id: WEEKLY_ID,
			title: 'What did you get done this week?',
			body: 'Log it now while you still have the numbers.',
			weekly: { weekday: journal.reminder.weekday, hour, minute }
		},
		...dated
	];
}
