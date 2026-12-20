<script lang="ts">
	import { addMonths, daysBetween, formatDay, formatLong } from '../lib/dates';
	import type { Entry, Period } from '../lib/journal';
	import { counselings } from '../lib/ncoer';

	let { period, done, today }: { period: Period; done: Entry[]; today: string } = $props();

	const length = $derived(daysBetween(period.start, period.thru) + 1);
	const place = (day: string) => (daysBetween(period.start, day) / length) * 100;

	// One bar per week, up to a year's worth, so a stretch with nothing logged shows as a gap.
	const bars = $derived.by(() => {
		const count = Math.max(1, Math.min(52, Math.ceil(length / 7)));
		const totals = Array.from({ length: count }, () => 0);
		for (const { date } of done) {
			const slot = Math.floor((daysBetween(period.start, date!) / length) * count);
			if (slot >= 0 && slot < count) totals[slot]!++;
		}
		const most = Math.max(2, ...totals);
		return totals.map((total, slot) => ({
			slot,
			height: total ? 22 + (total / most) * 78 : 0,
			ahead: (slot / count) * 100 > place(today)
		}));
	});

	const months = $derived.by(() => {
		const step = length > 190 ? 2 : 1;
		const first = period.start.endsWith('-01') ? period.start : `${addMonths(period.start, 1).slice(0, 8)}01`;
		const list: string[] = [];
		for (let day = first; place(day) < 96; day = addMonths(day, step)) list.push(day);
		return list;
	});

	const now = $derived(Math.min(100, Math.max(0, place(today))));
	const summary = $derived(
		`${done.length} logged between ${formatLong(period.start)} and ${formatLong(period.thru)}, with ${counselings(period).length} counselings planned.`
	);
</script>

<div class="ruler" role="img" aria-label={summary}>
	<div class="bars">
		{#each bars as { slot, height, ahead } (slot)}
			<i class={{ ahead, empty: !height }} style:--height="{height}%"></i>
		{/each}
		<b class="now" style:--at="{now}%"></b>
	</div>
	<div class="marks">
		{#each counselings(period) as { key, due } (key)}
			<i class={{ met: period.counseled[key] }} style:--at="{place(due)}%"></i>
		{/each}
	</div>
	<div class="months">
		{#each months as day (day)}
			<span style:--at="{place(day)}%">{formatDay(day, { month: 'short' })}</span>
		{/each}
	</div>
</div>

<style>
	.bars {
		position: relative;
		display: flex;
		align-items: flex-end;
		gap: 2px;
		height: 52px;
	}
	.bars i {
		flex: 1;
		height: var(--height);
		border-radius: 1.5px 1.5px 0 0;
		background: var(--on-top);
	}
	.bars i.empty {
		height: 3px;
		border-radius: 0;
		background: var(--on-top-soft);
		opacity: 0.6;
	}
	.bars i.ahead {
		opacity: 0.25;
	}
	.now {
		position: absolute;
		left: var(--at);
		bottom: -3px;
		width: 2px;
		height: calc(100% + 3px);
		background: var(--amber);
	}
	.marks {
		position: relative;
		height: 14px;
	}
	.marks i {
		position: absolute;
		left: var(--at);
		top: 4px;
		width: 8px;
		height: 8px;
		margin-left: -4px;
		transform: rotate(45deg);
		border: 1.5px solid var(--amber);
	}
	.marks i.met {
		background: var(--amber);
	}
	.months {
		position: relative;
		height: 18px;
		font: 600 14px/18px var(--head);
		color: var(--on-top-soft);
	}
	.months span {
		position: absolute;
		left: var(--at);
	}
</style>
