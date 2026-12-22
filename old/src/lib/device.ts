import { App } from '@capacitor/app';
import { Clipboard } from '@capacitor/clipboard';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Haptics, NotificationType } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';
import { Share } from '@capacitor/share';
import type { PlannedReminder } from './reminders';

// The one file that talks to the phone. Everything else is plain web code.

export const isPhoneApp = Capacitor.isNativePlatform();
export const platform = Capacitor.getPlatform();
/** The single-file browser preview runs in a frame that blocks downloads. */
export const canSaveFiles = import.meta.env.MODE !== 'preview';

const KEY = 'journal';

/** UserDefaults on iOS, SharedPreferences on Android, localStorage in a browser. */
export async function readSaved(): Promise<string | null> {
	if (!isPhoneApp) {
		try {
			void localStorage.length;
		} catch {
			// This browser blocks storage, so there is no saved journal to protect. Saving will show a warning.
			return null;
		}
	}
	return (await Preferences.get({ key: KEY })).value;
}
export const writeSaved = (value: string) => Preferences.set({ key: KEY, value });

/** Unfinished text. Losing it is annoying, not harmful, so failures stay quiet. */
export const draft = {
	read(): string | null {
		try {
			return localStorage.getItem('draft');
		} catch {
			return null;
		}
	},
	write(value: string | null) {
		try {
			if (value === null) localStorage.removeItem('draft');
			else localStorage.setItem('draft', value);
		} catch {
			// Private browsing can refuse storage.
		}
	}
};

export function celebrate() {
	if (isPhoneApp) Haptics.notification({ type: NotificationType.Success }).catch(() => undefined);
}

export async function copy(text: string) {
	await Clipboard.write({ string: text });
}

/** True when something was picked in the share sheet. */
export async function shareText(title: string, text: string): Promise<boolean> {
	try {
		await Share.share({ title, text });
		return true;
	} catch (error) {
		// Closing the share sheet without picking anything is reported as an error.
		if (!/cancel/i.test(String(error))) throw error;
		return false;
	}
}

export async function saveBackup(name: string, text: string) {
	if (isPhoneApp) {
		const { uri } = await Filesystem.writeFile({
			path: name,
			data: text,
			directory: Directory.Cache,
			encoding: Encoding.UTF8
		});
		try {
			await Share.share({ title: name, files: [uri] });
		} catch (error) {
			if (!/cancel/i.test(String(error))) throw error;
		}
		return;
	}
	const link = document.createElement('a');
	link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
	link.download = name;
	link.click();
	setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export async function allowReminders(): Promise<boolean> {
	return (await LocalNotifications.requestPermissions()).display === 'granted';
}

export async function scheduleReminders(reminders: PlannedReminder[]) {
	if (!isPhoneApp) return;
	const { notifications } = await LocalNotifications.getPending();
	if (notifications.length) await LocalNotifications.cancel({ notifications: notifications.map(({ id }) => ({ id })) });
	if (!reminders.length) return;
	await LocalNotifications.schedule({
		notifications: reminders.map(({ id, title, body, at, weekly }) => ({
			id,
			title,
			body,
			schedule: weekly ? { on: weekly } : { at, allowWhileIdle: true }
		}))
	});
}

/** Android's back gesture closes the open sheet first, then leaves the app. */
export function onBack(close: () => boolean) {
	if (platform !== 'android') return;
	void App.addListener('backButton', () => {
		if (!close()) void App.minimizeApp();
	});
}
