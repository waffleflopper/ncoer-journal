import { svelte } from '@sveltejs/vite-plugin-svelte';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { defineConfig } from 'vitest/config';

// `--mode preview` writes one self-contained HTML file for sharing in a browser.
export default defineConfig(({ mode }) => ({
	base: './',
	plugins: [svelte(), mode === 'preview' && viteSingleFile()],
	build: { outDir: mode === 'preview' ? 'dist-preview' : 'dist' },
	test: { include: ['src/**/*.test.ts'] }
}));
