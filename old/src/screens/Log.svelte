<script lang="ts">
	import Search from '@lucide/svelte/icons/search';
	import Settings from '@lucide/svelte/icons/settings-2';
	import { flip } from 'svelte/animate';
	import { slide } from 'svelte/transition';
	import { daysBetween, dueLabel, formatDay, formatLong } from '../lib/dates';
	import { stageOf, type Entry } from '../lib/journal';
	import { accomplishmentsSince, blockName, counselingDue } from '../lib/ncoer';
	import { store } from '../lib/store.svelte';
	import { motion, ui } from '../lib/ui.svelte';
	import Ruler from '../parts/Ruler.svelte';

	const STATUS = {
		unwritten: 'No bullet yet',
		draft: 'Bullet to check',
		changed: 'Bullet out of date',
		ready: 'Bullet ready'
	};

	let words = $state('');
	let onlyMissing = $state(false);
	let allTodos = $state(false);

	const left = $derived(daysBetween(store.today, store.period.thru));
	const ended = $derived(left < 0);
	const missing = $derived(store.done.filter(({ impact }) => !impact.trim()).length);
	const session = $derived(ended ? null : counselingDue(store.period, store.today));
	const lastCounseled = $derived(Object.values(store.period.counseled).sort().at(-1) ?? store.period.start);

	const query = $derived(words.trim().toLowerCase());
	const matches = (entry: Entry) =>
		!query ||
		`${entry.what} ${entry.impact} ${entry.plan} ${entry.block ? blockName(entry.block) : ''}`
			.toLowerCase()
			.includes(query);
	const todos = $derived(onlyMissing ? [] : store.todos.filter(matches));
	const shownTodos = $derived(allTodos || query ? todos : todos.slice(0, 4));
	const done = $derived(store.done.filter((entry) => matches(entry) && (!onlyMissing || !entry.impact.trim())));
	const months = $derived.by(() => {
		const groups: [month: string, entries: Entry[]][] = [];
		for (const entry of done) {
			const month = entry.date!.slice(0, 7);
			if (groups.at(-1)?.[0] === month) groups.at(-1)![1].push(entry);
			else groups.push([month, [entry]]);
		}
		return groups;
	});

	// The last missing impact was just filled in, so there is nothing left to filter by.
	$effect(() => {
		if (!missing) onlyMissing = false;
	});

	function markCounseled(key: string, name: string) {
		store.setCounseled(key, store.today);
		ui.say(`${name} marked done`, { name: 'Undo', run: () => store.setCounseled(key, null) });
	}
</script>

<header>
	<div class="top">
		<p>{formatLong(store.period.start)} to {formatLong(store.period.thru)}</p>
		<button type="button" class="icon-btn" aria-label="Settings" onclick={() => ui.open({ kind: 'settings' })}>
			<Settings size={24} />
		</button>
	</div>
	<h1>
		{#if ended}Period ended{:else if daysBetween(store.today, store.period.start) > 0}Starts {formatDay(
				store.period.start
			)}{:else}<span>{left}</span> {left === 1 ? 'day' : 'days'} left{/if}
	</h1>
	<Ruler period={store.period} done={store.done} today={store.today} />
</header>

<main>
	{#if store.journal.sample}
		<p class="sample">
			These entries are made up.
			<button type="button" class="link" onclick={() => store.leaveSample()}>Start my own</button>
		</p>
	{/if}
	{#if ended}
		<section class="notice">
			<h2>This rating period is over</h2>
			<p>Share your bullets with your rater, then start the next one.</p>
			<div class="actions">
				<button type="button" class="btn main" onclick={() => ui.open({ kind: 'next-period' })}>
					Start the next period
				</button>
			</div>
		</section>
	{:else if session}
		<section class="notice">
			<h2>{session.name} {session.due < store.today ? 'was due' : 'is due'} {formatDay(session.due)}</h2>
			<div class="actions">
				{#if store.done.some(({ date }) => date! >= lastCounseled)}
					<button
						type="button"
						class="link"
						onclick={() => ui.copy(accomplishmentsSince(store.done, lastCounseled), 'Talking points copied')}
					>
						Copy what I’ve done since {lastCounseled === store.period.start ? 'the start' : 'the last one'}
					</button>
				{/if}
				<button type="button" class="link" onclick={() => markCounseled(session.key, session.name)}>Mark done</button>
			</div>
		</section>
	{/if}

	{#if store.done.length + store.todos.length > 5}
		<div class="find">
			<div class="search">
				<Search size={20} aria-hidden="true" />
				<input id="search" type="search" bind:value={words} placeholder="Search" aria-label="Search your journal" />
			</div>
			{#if missing}
				<button type="button" class="chip" aria-pressed={onlyMissing} onclick={() => (onlyMissing = !onlyMissing)}>
					Needs impact ({missing})
				</button>
			{/if}
		</div>
	{/if}

	{#if todos.length}
		<section>
			<h2>To do</h2>
			<ul>
				{#each shownTodos as entry (entry.id)}
					<li class="todo" animate:flip={motion(220)} out:slide={motion(200)}>
						<button
							type="button"
							class="check"
							aria-label="Check off: {entry.plan}"
							onclick={() => ui.open({ kind: 'complete', id: entry.id })}
						>
							<i></i>
						</button>
						<button type="button" class="text" onclick={() => ui.open({ kind: 'edit', id: entry.id })}>
							<span>{entry.plan}</span>
							{#if entry.due || entry.block}
								<small>
									{#if entry.due}<b class={{ late: entry.due < store.today }}>
											{dueLabel(entry.due, store.today)}
										</b>{/if}
									{#if entry.block}<span>{blockName(entry.block)}</span>{/if}
								</small>
							{/if}
						</button>
					</li>
				{/each}
			</ul>
			{#if todos.length > shownTodos.length}
				<button type="button" class="link" onclick={() => (allTodos = true)}>Show all {todos.length}</button>
			{/if}
		</section>
	{/if}

	{#each months as [month, entries] (month)}
		<section>
			<h2>{formatDay(`${month}-01`, { month: 'long', year: 'numeric' })}</h2>
			<ul>
				{#each entries as entry (entry.id)}
					<li class="done" animate:flip={motion(220)} in:slide={motion(260)}>
						<time datetime={entry.date}>
							<b>{formatDay(entry.date!, { day: 'numeric' })}</b>{formatDay(entry.date!, { weekday: 'short' })}
						</time>
						<button type="button" class="text" onclick={() => ui.open({ kind: 'edit', id: entry.id })}>
							<span class="what">{entry.what}</span>
							{#if entry.impact}<span class="impact">{entry.impact}</span>{:else}<span class="add">
									Add the impact
								</span>{/if}
							<small>
								<span>{STATUS[stageOf(entry)]}</span>{#if entry.block}<span>{blockName(entry.block)}</span>{/if}
							</small>
						</button>
					</li>
				{/each}
			</ul>
		</section>
	{/each}

	{#if !store.done.length && !store.todos.length}
		<section class="empty">
			<h2>Start with last week</h2>
			<p>What’s one thing you got done? Log it while you still remember the numbers.</p>
			<button type="button" class="btn main" onclick={() => ui.open({ kind: 'add', mode: 'done', block: null })}>
				Log something I did
			</button>
			<button type="button" class="btn" onclick={() => ui.open({ kind: 'add', mode: 'todo', block: null })}>
				Add a to-do
			</button>
		</section>
	{:else if !done.length && !todos.length}
		<p class="none">Nothing matches “{words.trim()}”.</p>
	{/if}
</main>

<style>
	header {
		background: var(--top);
		color: var(--on-top);
		padding: calc(var(--safe-top) + 8px) max(20px, calc(50vw - 280px)) 14px;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-right: -10px;
		font-size: 15px;
		color: var(--on-top-soft);
	}
	h1 {
		font-size: 34px;
		margin-bottom: 14px;
	}
	h1 span {
		font-size: 64px;
		line-height: 0.85;
		font-variant-numeric: tabular-nums;
	}
	main {
		max-width: 600px;
		margin: 0 auto;
		padding: 0 20px calc(120px + var(--safe-bottom));
	}
	section {
		padding-top: 26px;
	}
	section > h2 {
		font-size: 22px;
		padding-bottom: 8px;
		border-bottom: 1px solid var(--line);
	}
	.notice {
		margin: 0 -20px;
		padding: 16px 20px 6px;
		background: var(--amber-wash);
	}
	.notice > h2 {
		border: 0;
		padding-bottom: 2px;
	}
	.sample {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		column-gap: 16px;
		margin: 0 -20px;
		padding: 4px 20px;
		background: var(--fill);
		font-size: 16px;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0 24px;
	}
	.actions .btn {
		margin: 12px 0 10px;
	}
	.find {
		display: flex;
		gap: 10px;
		padding-top: 18px;
	}
	.search {
		position: relative;
		flex: 1;
		color: var(--soft);
	}
	.search :global(svg) {
		position: absolute;
		left: 12px;
		top: 12px;
	}
	.search input {
		width: 100%;
		height: 44px;
		padding: 0 12px 0 40px;
		border: 1px solid var(--edge);
		border-radius: 22px;
		background: var(--raised);
		color: var(--ink);
	}
	.find .chip {
		flex: none;
	}
	li {
		display: flex;
		border-bottom: 1px solid var(--line);
	}
	.text {
		flex: 1;
		display: grid;
		gap: 3px;
		padding: 13px 0;
	}
	.text:active {
		opacity: 0.6;
	}
	.check {
		display: flex;
		align-items: flex-start;
		width: 46px;
		min-height: 52px;
		padding-top: 13px;
		flex: none;
	}
	.check i {
		width: 26px;
		height: 26px;
		border: 2px solid var(--edge);
		border-radius: 7px;
	}
	.check:active i {
		background: var(--amber);
		border-color: var(--amber);
	}
	time {
		width: 46px;
		flex: none;
		padding-top: 13px;
		font: 600 14px/1.2 var(--head);
		color: var(--soft);
	}
	time b {
		display: block;
		font-size: 24px;
		line-height: 1;
		color: var(--ink);
	}
	.what {
		font-weight: 600;
		line-height: 1.35;
	}
	.impact {
		color: var(--soft);
		font-size: 16px;
	}
	.add {
		font: 600 17px/1.4 var(--head);
		color: var(--amber-ink);
	}
	small {
		display: flex;
		gap: 14px;
		font: 600 15px/1.3 var(--head);
		color: var(--soft);
	}
	small b {
		font-weight: 600;
		color: var(--ink);
	}
	small b.late {
		color: var(--red);
	}
	.empty {
		display: grid;
		gap: 12px;
		padding-top: 40px;
	}
	.empty > h2 {
		font-size: 30px;
		border: 0;
		padding: 0;
	}
	.none {
		padding-top: 40px;
		text-align: center;
		color: var(--soft);
	}
</style>
