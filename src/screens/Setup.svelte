<script lang="ts">
	import { store, type PeriodFields } from '../lib/store.svelte';
	import PeriodForm from '../parts/PeriodForm.svelte';
	import RestoreButton from '../parts/RestoreButton.svelte';

	let value = $state<PeriodFields>({ start: '', thru: '', form: '9-2', component: 'active' });
	const ready = $derived(value.start !== '' && value.thru > value.start);
</script>

<header>
	<h1>Write it down now. Thank yourself at NCOER time.</h1>
	<p>You write it in plain words. AI turns it into NCOER bullets for you to check and share.</p>
</header>
<main>
	<form
		onsubmit={(event) => {
			event.preventDefault();
			if (ready) store.start($state.snapshot(value));
		}}
	>
		<PeriodForm bind:value followStart />
		<button class="btn main wide" disabled={!ready}>Start my journal</button>
	</form>
	<button type="button" class="btn wide" onclick={() => store.startSample()}>Look around with sample entries</button>
	<RestoreButton label="I have a backup" />
	<p class="small">
		Your journal stays on this device until you ask for bullets or share them. Writing bullets sends those entries to
		Claude, an AI service. Leave out classified information, CUI and other people’s names and personal details. This is
		a personal tool, not an official Army app.
	</p>
</main>

<style>
	header {
		background: var(--top);
		color: var(--on-top);
		padding: calc(var(--safe-top) + 44px) max(20px, calc(50vw - 280px)) 28px;
	}
	h1 {
		font-size: 40px;
		line-height: 1;
	}
	header p {
		padding-top: 12px;
		color: var(--on-top-soft);
	}
	main,
	form {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 24px;
	}
	main {
		max-width: 600px;
		margin: 0 auto;
		padding: 26px 20px calc(32px + var(--safe-bottom));
		gap: 14px;
	}
</style>
