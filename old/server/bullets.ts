import Anthropic from '@anthropic-ai/sdk';
import { betaJSONSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/beta/json-schema';
import { FORMS, type FormId } from '../src/lib/ncoer';
import {
	BATCH,
	instructions,
	isBlock,
	MAX_CHANGE,
	MAX_NOTE,
	notesAsText,
	readReply,
	REPLY_SCHEMA,
	type Note
} from '../src/lib/writer';

// The Claude key stays here. It must never be built into the app, where anyone could read it.
// Nothing is stored or logged except the kind of failure.

const answer = (status: number, body: object) => Response.json(body, { status });
const fail = (status: number, error: string) => answer(status, { error });

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length <= max;

function readNote(value: unknown): Note | null {
	if (!isObject(value)) return null;
	const { what, impact, block, rework } = value;
	if (!isText(what, MAX_NOTE) || !what.trim() || !isText(impact, MAX_NOTE)) return null;
	if (block !== null && !isBlock(block)) return null;
	if (rework === undefined) return { what, impact, block };
	if (!isObject(rework) || !isText(rework.current, MAX_NOTE) || !isText(rework.change, MAX_CHANGE)) return null;
	return { what, impact, block, rework: { current: rework.current, change: rework.change } };
}

function readRequest(body: unknown): { form: FormId; notes: Note[] } | null {
	if (!isObject(body) || !Array.isArray(body.notes)) return null;
	const form = FORMS.find(({ id }) => id === body.form)?.id;
	const notes = body.notes.map(readNote).filter((note) => note !== null);
	if (!form || !notes.length || notes.length > BATCH || notes.length !== body.notes.length) return null;
	return { form, notes };
}

export async function writeBullets(request: Request): Promise<Response> {
	if (request.method !== 'POST') return fail(405, 'Use POST.');
	const asked = readRequest(await request.json().catch(() => null));
	if (!asked) return fail(400, 'Those entries could not be read.');
	const { form, notes } = asked;
	try {
		const reply = await new Anthropic().beta.messages.parse(
			{
				model: 'claude-opus-5-5',
				max_tokens: 16000,
				// If a safety filter wrongly declines a note, another Claude model answers instead.
				betas: ['server-side-fallback-2026-07-01'],
				fallbacks: 'default',
				system: instructions(form),
				messages: [{ role: 'user', content: notesAsText(notes) }],
				output_config: { effort: 'medium', format: betaJSONSchemaOutputFormat(REPLY_SCHEMA) }
			},
			{ signal: request.signal, timeout: 120_000, maxRetries: 1 }
		);
		if (reply.stop_reason === 'refusal') return fail(422, 'Claude would not write these. Check the wording.');
		return answer(200, { bullets: readReply(reply.parsed_output, notes, form) });
	} catch (error) {
		console.error('Writing bullets failed:', error instanceof Error ? error.name : 'unknown');
		if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.CredentialsError) {
			return fail(503, 'AI writing isn’t set up on the server yet. You can still write bullets yourself.');
		}
		if (error instanceof Anthropic.RateLimitError) return fail(429, 'Claude is busy. Try again in a minute.');
		if (error instanceof Anthropic.APIError) return fail(502, 'Claude could not be reached. Try again.');
		return fail(502, 'The reply could not be used. Try again.');
	}
}
