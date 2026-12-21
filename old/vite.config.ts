import { svelte } from '@sveltejs/vite-plugin-svelte';
import { existsSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Connect, Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { defineConfig } from 'vitest/config';
import { writeBullets } from './server/bullets';

const MAX_BODY = 100_000;

async function handle(req: IncomingMessage, res: ServerResponse) {
	const chunks: Buffer[] = [];
	let size = 0;
	for await (const chunk of req as AsyncIterable<Buffer>) {
		size += chunk.length;
		if (size > MAX_BODY) return void res.writeHead(413).end();
		chunks.push(chunk);
	}
	const gone = new AbortController();
	res.on('close', () => gone.abort());
	const hasBody = req.method === 'POST';
	const response = await writeBullets(
		new Request('http://localhost/api/bullets', {
			method: req.method,
			body: hasBody ? Buffer.concat(chunks) : undefined,
			signal: gone.signal
		})
	);
	res.writeHead(response.status, { 'content-type': 'application/json' }).end(await response.text());
}

/** Runs the bullet server inside `npm run dev` and `npm run preview`, so there is nothing else to start. */
function bulletServer(): Plugin {
	const mount = ({ middlewares }: { middlewares: Connect.Server }) => {
		if (existsSync('.env')) process.loadEnvFile('.env');
		middlewares.use('/api/bullets', (req, res, next) => void handle(req, res).catch(next));
	};
	return { name: 'bullet-server', configureServer: mount, configurePreviewServer: mount };
}

// `--mode preview` writes one self-contained HTML file for sharing in a browser.
export default defineConfig(({ mode }) => ({
	base: './',
	plugins: [svelte(), bulletServer(), mode === 'preview' && viteSingleFile()],
	build: { outDir: mode === 'preview' ? 'dist-preview' : 'dist' },
	test: { include: ['src/**/*.test.ts', 'server/**/*.test.ts'] }
}));
