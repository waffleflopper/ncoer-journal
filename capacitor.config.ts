import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
	appId: 'com.trooptotask.ncoerjournal',
	appName: 'NCOER Journal',
	webDir: 'dist',
	// The header is near-black in both themes, so the clock and battery stay light.
	plugins: { SystemBars: { style: 'DARK' } }
};

export default config;
