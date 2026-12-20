import type { FormId } from './ncoer';
import { instructions, notesAsText, readReply, type Note, type Written } from './writer';

// Two ways to reach Claude. The app asks our server, which holds the key. The shared browser preview has no server,
// so it asks through the Claude account of whoever has the page open.

type Sample = { json(input: string, options: { signal: AbortSignal; cache: false }): Promise<unknown> };
declare global {
	interface Window {
		claude?: { use(name: 'sample'): Promise<Sample | null> };
	}
}

const PREVIEW_PROBLEMS: Record<string, string> = {
	not_granted: 'You didn’t allow this page to use Claude. Reload it to be asked again.',
	rate_limited: 'Claude is busy or you’ve reached your usage limit. Try again later.',
	session_expired: 'Sign in to Claude again, then reload.',
	refused: 'Claude would not write these. Check the wording.'
};

async function askFromPreview(form: FormId, notes: Note[], signal: AbortSignal): Promise<Written[]> {
	const sample = await window.claude?.use('sample');
	if (!sample) throw new Error('AI writing works when this page is open in Claude and you’re signed in.');
	const input = `${instructions(form)}\n\nReply with only JSON in this shape: {"comments":[{"note":1,"text":"","block":"leads","also_fits":null,"why":"","missing":""}]}\n\nNotes:\n${notesAsText(notes)}`;
	let reply: unknown;
	try {
		reply = await sample.json(input, { signal, cache: false });
	} catch (error) {
		const { code = '' } = (error ?? {}) as { code?: string };
		throw new Error(PREVIEW_PROBLEMS[code] ?? 'Claude could not be reached. Try again.');
	}
	return readReply(reply, notes, form);
}

async function askServer(form: FormId, notes: Note[], signal: AbortSignal): Promise<Written[]> {
	const response = await fetch('/api/bullets', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ form, notes }),
		signal
	}).catch(() => null);
	const body = (await response?.json().catch(() => null)) as { bullets?: Written[]; error?: string } | null;
	if (response?.ok && body?.bullets?.length === notes.length) return body.bullets;
	throw new Error(body?.error ?? 'You need a connection to write bullets. Your entries are safe.');
}

export const askForBullets = import.meta.env.MODE === 'preview' ? askFromPreview : askServer;
