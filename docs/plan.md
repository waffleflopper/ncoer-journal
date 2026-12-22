# Plan

1. **Trial.** Done. One screen on the website, desktop and Android with encrypted offline sync.
2. **Foundation.** Done. The checks also run on GitHub.
3. **Rebuild every screen**, then delete `old/`. Journals saved by the old app must open.
   - Bullets: the rule for what can be shared is done. `models/bullets.qnt` proves it for two devices that disagree. A device that hasn't synced yet can still share a bullet the other device has since outdated.
   - Bullets: writing one by hand, checking it, choosing its block and starring it are done. So are Claude's suggestions, tested against a stand-in and never the real Claude. Next is sharing. Every bullet uses the SSG to MSG form until setup is rebuilt.
   - Open the website with no connection.
   - Keep a half-written entry when its sheet closes.
4. **Go online**: login, sync, and a limit on Claude use per person.
5. **Release** the desktop and phone apps. Then automatic merging, when Robert turns it on.

## Before going online

- Decide whether notes that may name Soldiers can sit on a commercial server, even encrypted.
- Store the device code somewhere safer than browser storage. It works like a password.
- Writing bullets has no login or limit yet. Online, anyone could spend Robert's money with it.
- Try the real Claude on sample notes and read what it writes. This costs a little.
- Press Stop on the hosted app and check that Claude stops too. The local server can't show it.
- An open app keeps its sync connection, and Cloudflare bills for that time. Measure it or let connections sleep.
- "Connected" means the socket is open. It should mean the server answered.
- Android may copy the journal into the owner's Google backup. Decide whether to allow it.
- Settle the app id `com.ncoerjournal.app`. It can't change after the first store release.

## Automatic merging

Off until Robert turns it on. It then needs passing checks, evidence, and a review by a separate agent under its own GitHub account. The paths in `.github/CODEOWNERS` always need Robert, as do login, billing, deleting data and what Claude is told. Store releases always need Robert.

## Device limits

Sync needs Ed25519 in the browser: Chrome 137, Firefox 129 or Safari 17. Older devices still save entries and say they can't sync.

The emulated phone has no status bar, so it can't show whether the app clears the top of the screen. Check that on a real phone.
