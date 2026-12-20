# NCOER Journal (prototype)

A phone app for one NCO to track accomplishments across a rating period and turn them into NCOER bullets. It is separate from the TroopToTask web app. It has its own packages and shares no code or data with it.

## Run it

```bash
cd mobile/ncoer
npm install
npm run dev      # open the printed Network address on a phone on the same Wi-Fi
npm test         # date, bullet, counseling, backup and reminder rules
npm run check    # types
```

`npm run build:preview` writes the whole app as one file, `dist-preview/index.html`.

## Build the phone app

Capacitor wraps the same code as a real iPhone and Android app. The native projects are not created yet. Android needs Android Studio. iPhone needs a Mac with Xcode.

```bash
npm run build
npx cap add android   # once
npx cap add ios       # once
npm run sync          # after every change
npx cap open android  # or ios
```

Commit the `android` and `ios` folders once they exist, because icons, signing and permissions live there.

## How it is put together

| File                                               | Job                                                                    |
| -------------------------------------------------- | ---------------------------------------------------------------------- |
| [src/lib/ncoer.ts](src/lib/ncoer.ts)               | Part IV blocks, bullet drafting and tips, counseling dates             |
| [src/lib/journal.ts](src/lib/journal.ts)           | The saved data, backup checks and merging two copies                   |
| [src/lib/store.svelte.ts](src/lib/store.svelte.ts) | Every change to the journal                                            |
| [src/lib/device.ts](src/lib/device.ts)             | The only file that talks to the phone: storage, reminders, share sheet |

Bullet rules follow DA PAM 623-3 (12 February 2025), paragraphs 3-6 and 3-11. Counseling dates follow AR 623-3 (2025).

## Adding login and sync later

The journal lives on the device. Every record already has a unique id, an `updatedAt` stamp and a `deletedAt` mark, and `merge()` combines two copies by the latest edit. A sync would send changed records to the cloud, pull the other device's and pass both to `merge()`. Two limits to settle then: if both devices edit the same entry, the older edit is lost, and the stamps trust each device's clock.

## Not done

- Reminders, the share sheet, haptics and the Android back gesture have not run on a phone.
- There is no app icon or splash screen yet.
- Data is not encrypted by the app, and the phone's own cloud backup may include it.
