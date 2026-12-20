// Every date in the journal is a local calendar day written YYYY-MM-DD. Arithmetic runs in UTC so a
// daylight-saving change can never add or drop a day.
const DAY = 86_400_000;

const toUtc = (day: string) => Date.parse(`${day}T00:00:00Z`);
const fromUtc = (time: number) => new Date(time).toISOString().slice(0, 10);

export function isDay(value: unknown): value is string {
	return (
		typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && toUtc(value) > 0 && fromUtc(toUtc(value)) === value
	);
}

export function today(now = new Date()): string {
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export const addDays = (day: string, count: number) => fromUtc(toUtc(day) + count * DAY);

/** Keeps the day of the month where the target month has it, otherwise uses that month's last day. */
export function addMonths(day: string, count: number): string {
	const date = new Date(toUtc(day));
	const wanted = date.getUTCDate();
	date.setUTCDate(1);
	date.setUTCMonth(date.getUTCMonth() + count);
	const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
	date.setUTCDate(Math.min(wanted, last));
	return fromUtc(date.getTime());
}

export const daysBetween = (from: string, to: string) => Math.round((toUtc(to) - toUtc(from)) / DAY);

/** A one-year rating period: 1 Nov 2026 runs through 31 Oct 2027. */
export const yearFrom = (start: string) => addDays(addMonths(start, 12), -1);

export function formatDay(day: string, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) {
	return new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(toUtc(day));
}

export const formatLong = (day: string) => formatDay(day, { month: 'short', day: 'numeric', year: 'numeric' });

export function dueLabel(due: string, now: string): string {
	const days = daysBetween(now, due);
	if (days < 0) return days === -1 ? 'Due yesterday' : `${-days} days overdue`;
	if (days === 0) return 'Due today';
	if (days === 1) return 'Due tomorrow';
	if (days < 7) return `Due ${formatDay(due, { weekday: 'long' })}`;
	return `Due ${formatDay(due)}`;
}
