import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { writeBullets } from './bullets';

// A stand-in for Claude, so these tests cost nothing and need no key.
let claude: Server;
let asked: { path: string; headers: Record<string, unknown>; body: Record<string, any> } | null;
let reply: { status: number; body: object };

const message = (text: string, stop_reason = 'end_turn') => ({
	status: 200,
	body: {
		id: 'msg_1',
		type: 'message',
		role: 'assistant',
		model: 'claude-opus-5-5',
		content: text ? [{ type: 'text', text }] : [],
		stop_reason,
		usage: { input_tokens: 1, output_tokens: 1 }
	}
});
const comment = { note: 1, text: 'o ran the range', block: 'leads', also_fits: null, why: 'It fits.', missing: '' };
const note = { what: 'Ran the range', impact: '', block: null };
const post = (body: unknown) =>
	writeBullets(new Request('http://localhost/api/bullets', { method: 'POST', body: JSON.stringify(body) }));

beforeAll(async () => {
	claude = createServer(async (req, res) => {
		let body = '';
		for await (const chunk of req) body += chunk;
		asked = { path: req.url!, headers: req.headers, body: JSON.parse(body) };
		res
			.writeHead(reply.status, { 'content-type': 'application/json', 'x-should-retry': 'false' })
			.end(JSON.stringify(reply.body));
	});
	await new Promise<void>((ready) => claude.listen(0, '127.0.0.1', ready));
	vi.stubEnv('ANTHROPIC_BASE_URL', `http://127.0.0.1:${(claude.address() as AddressInfo).port}`);
	vi.stubEnv('ANTHROPIC_API_KEY', 'test');
	vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
beforeEach(() => (asked = null));
afterAll(() => {
	vi.unstubAllEnvs();
	claude.close();
});

it('sends the notes and returns checked bullets', async () => {
	reply = message(JSON.stringify({ comments: [comment] }));
	const response = await post({
		form: '9-2',
		notes: [{ ...note, rework: { current: 'o ran it', change: 'Shorter' } }]
	});
	expect(await response.json()).toEqual({
		bullets: [{ text: 'o ran the range', block: 'leads', alsoFits: null, why: 'It fits.', missing: '' }]
	});
	expect(asked!.path).toMatch(/^\/v1\/messages/);
	expect(asked!.headers['anthropic-beta']).toContain('server-side-fallback-2026-07-01');
	expect(asked!.body).toMatchObject({ model: 'claude-opus-5-5', fallbacks: 'default' });
	expect(asked!.body.output_config.format.type).toBe('json_schema');
	expect(asked!.body.system).toContain('DA Form 2166-9-2');
	expect(JSON.parse(asked!.body.messages[0].content)).toEqual([
		{ note: 1, what: 'Ran the range', impact: '', rework: { current: 'o ran it', change: 'Shorter' } }
	]);
});

it('turns away bad requests before they cost anything', async () => {
	for (const body of [
		{ form: '9-2', notes: [] },
		{ form: '9-9', notes: [note] },
		{ form: '9-2', notes: Array(7).fill(note) },
		{ form: '9-2', notes: [{ ...note, what: 'x'.repeat(1501) }] },
		{ form: '9-2', notes: [note, { what: 5 }] },
		'hello'
	]) {
		expect((await post(body)).status).toBe(400);
	}
	expect(asked).toBeNull();
});

it('explains a refusal, an unusable answer, a bad key and a busy service', async () => {
	const notes = { form: '9-2', notes: [note] };
	const result = async () => {
		const response = await post(notes);
		return [response.status, ((await response.json()) as { error: string }).error];
	};
	const failure = (status: number, type: string) => ({
		status,
		body: { type: 'error', error: { type, message: 'x' } }
	});
	reply = message('', 'refusal');
	expect(await result()).toEqual([422, 'Claude would not write these. Check the wording.']);
	reply = message(JSON.stringify({ comments: [] }));
	expect(await result()).toEqual([502, 'The reply could not be used. Try again.']);
	reply = message('{"comments": [', 'max_tokens');
	expect((await result())[0]).toBe(502);
	reply = failure(401, 'authentication_error');
	expect(await result()).toEqual([
		503,
		'AI writing isn’t set up on the server yet. You can still write bullets yourself.'
	]);
	reply = failure(429, 'rate_limit_error');
	expect((await result())[0]).toBe(429);
	reply = failure(500, 'api_error');
	expect((await result())[0]).toBe(502);
});
