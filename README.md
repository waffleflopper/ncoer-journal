# NCOER Journal (prototype)

A phone app for one NCO to track a rating period. They write what they did in plain words. Claude turns it into NCOER bullets and suggests which attribute or competency each one supports. The NCO checks each bullet, then shares them with their rater and senior rater.

## Run it

```bash
npm install
npm run dev      # open the printed Network address on a phone on the same Wi-Fi
npm test
npm run check    # types
npm run format
```

Writing bullets needs a Claude sign-in on this computer. Everything else works without one. Use either:

- `ant auth login`, which signs in to a Claude Console account in the browser. If Claude Code warns that its own login is expiring, run `/login` there first.
- `ANTHROPIC_API_KEY=...` in a file named `.env`. Git ignores it.

Anyone on the same Wi-Fi can use the address `npm run dev` prints, and the bullets they write are billed to you.

`npm run build:preview` writes the whole app as one file, `dist-preview/index.html`. Published as a Claude artifact, it uses the viewer's own Claude account, so it needs no key.

## How a bullet gets written

1. An entry is two plain notes: what happened and what the impact was.
2. The app sends those notes to `/api/bullets`, up to six at a time. Rater names and emails are not sent.
3. [server/bullets.ts](server/bullets.ts) asks Claude with the instructions in [src/lib/writer.ts](src/lib/writer.ts). Claude may not add facts, and it returns a question when a detail would make the bullet stronger. If a safety filter declines a note, another Claude model answers instead (`fallbacks`).
4. The app flags any number in the bullet that is not in the notes.
5. The bullet stays a suggestion until the NCO uses it. Only checked bullets can be shared. If the entry changes later, its bullet is held back until it is checked again.

## Build the phone app

Capacitor wraps the same code as an iPhone and Android app. The native projects are not created yet. Android needs Android Studio. iPhone needs a Mac with Xcode.

```bash
npm run build
npx cap add android   # once
npx cap add ios       # once
npm run sync          # after every change
npx cap open android  # or ios
```

Commit the `android` and `ios` folders once they exist, because icons, signing and permissions live there. Settle the app id in `capacitor.config.ts` before the first store release. It cannot change after that.

## How it is put together

| File                                                   | Job                                                                            |
| ------------------------------------------------------ | ------------------------------------------------------------------------------ |
| [src/lib/writer.ts](src/lib/writer.ts)                 | What Claude is told and how its answer is checked                              |
| [server/bullets.ts](server/bullets.ts)                 | The server side, where the Claude key stays. Runs inside `npm run dev` for now |
| [src/lib/ncoer.ts](src/lib/ncoer.ts)                   | Part IV blocks, bullet checks, the text a rater gets, counseling dates         |
| [src/lib/journal.ts](src/lib/journal.ts)               | The saved data, backup checks and merging two copies                           |
| [src/lib/store.svelte.ts](src/lib/store.svelte.ts)     | Every change to the journal                                                    |
| [src/lib/writing.svelte.ts](src/lib/writing.svelte.ts) | The bullets being written right now                                            |
| [src/lib/device.ts](src/lib/device.ts)                 | The only file that talks to the phone: storage, reminders, share sheet         |

Bullet rules follow DA PAM 623-3 (12 February 2025), paragraphs 3-6 and 3-11. Counseling dates follow AR 623-3 (2025).

## Not done

- The bullet server is not online, so an installed phone app cannot write bullets yet. Put it online together with sign-in and a limit per person. Without those, anyone could spend your money through it. `writeBullets` takes a standard `Request` and returns a `Response`, so it fits most hosts.
- Login and sync. Every record already has a unique id, an `updatedAt` stamp and a `deletedAt` mark, and `merge()` combines two copies by the latest edit. Two limits to settle then: if both devices edit the same entry, the older edit is lost, and the stamps trust each device's clock.
- Raters get text, not a link. They cannot comment or approve in the app.
- Reminders, the share sheet, haptics and the Android back gesture have not run on a phone.
- There is no app icon or splash screen yet.
- Data is not encrypted by the app, and the phone's own cloud backup may include it.
