# NCOER Journal

An Army NCO logs what they did in plain words. Claude turns it into NCOER bullets, the NCO checks them, and only checked bullets are shared. One app runs on the website, desktop and phones, and works with no signal.

`docs/plan.md` has the order of work and the decisions still open. `old/` is the Svelte prototype: read it for behavior, don't change it, and delete it once every screen is rebuilt.

## Commands

- `pnpm verify`: every check. It must pass before you say something is done.
- `pnpm screens [name]`: opens screens with sample data on Chrome and Safari, and saves pictures, video and logs in `evidence/`. Look at the pictures of any screen you change. Add new screens to `e2e/screens.e2e.ts`.
- `pnpm android`: builds the phone app and tests it on an emulated phone. Run it when you change `apps/mobile`, `packages/sync` or anything that touches the keyboard, Back or screen edges.

## Where code goes

- `models`: proofs of rules that must never break. Change the model before the code it covers.
- `packages/domain`: app rules as plain functions and Schemas. Knows nothing about screens or storage.
- `packages/sync`: saved data, encryption and sync.
- `packages/ui`: shared components. The only place that decides colors, sizes and spacing.
- `apps/web`: the screens, one folder per feature. Features don't import each other; pages put them together.
- `apps/desktop`, `apps/mobile`: thin shells around `apps/web`.
- `apps/server`: stores encrypted changes it can't read.

## Rules

- Never lose or overwrite what the user wrote. Data saved by any released version must keep opening.
- Use Effect, Effect UI and Schema. No React or Svelte. Check the installed source in `node_modules/effect/src` instead of guessing.
- Messages are facts in the past tense. Test screens with `Story.explore`, which tries every order of taps and results.
- Fix what a check finds. Don't silence, loosen or delete the check.
- Comment only to give a reason the code can't show, starting with `WHY:`, `SOURCE:` or `LIMIT:`.
- Ask Robert before adding a library, spending money, or putting anything online.
- Sample data only in tests, pictures and pull requests. Keys go in `.env`, never in git.
- Push one named branch at a time. Never use `--all` or `--mirror`: local history holds a private email address.
- Write to Robert in plain language, outcome first.
