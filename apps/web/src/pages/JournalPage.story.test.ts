import { assert, describe, it } from "@effect/vitest"
import { AccomplishmentId, logged } from "@ncoer/domain/Accomplishment"
import type { Written } from "@ncoer/domain/Bullet"
import { Day } from "@ncoer/domain/Day"
import { entriesPerRequest } from "@ncoer/domain/Writing"
import { Array, Schema } from "effect"
import { Story } from "effect/ui/testing"
import { AskClaude } from "#bullets/commands/AskClaude"
import { JournalPageMessage, JournalPageNoDeps, ReadToday, SaveChange } from "./JournalPage.ts"

const today = Day.make("2026-12-20")
const entry = logged(AccomplishmentId.make("a"), {
  what: "Ran a range",
  impact: "",
  date: Day.make("2026-11-02"),
})
const wording = { text: "o ran a range", block: "leads" } as const
const notes = { what: "Ran the range", impact: "", date: today }

const written: Written = {
  text: "o led a range",
  block: "leads",
  alsoFits: null,
  why: "",
  missing: "",
}

const moves = {
  messages: [
    JournalPageMessage.ClickedAdd(),
    JournalPageMessage.ClickedEntry({ entry }),
    JournalPageMessage.ClickedDevices(),
    JournalPageMessage.RequestedCloseSheet(),
    JournalPageMessage.SubmittedNotes({ notes }),
    JournalPageMessage.RequestedDelete(),
  ],
  commands: [
    [ReadToday, { success: () => [JournalPageMessage.SucceededReadToday({ today })] }],
    [
      SaveChange,
      { success: () => [JournalPageMessage.SucceededSave(), JournalPageMessage.FailedSave()] },
    ],
  ],
  depth: 7,
} as const

const bulletMoves = {
  ...moves,
  messages: [
    JournalPageMessage.ClickedBullet({ entry }),
    JournalPageMessage.ChangedBullet({ unsaved: true }),
    JournalPageMessage.ChangedBullet({ unsaved: false }),
    JournalPageMessage.ClickedEditNotes(),
    JournalPageMessage.ClickedDiscardBullet(),
    JournalPageMessage.ClickedKeepWriting(),
    JournalPageMessage.CheckedBullet({ wording }),
    JournalPageMessage.ReceivedSuggestion({ written }),
    JournalPageMessage.ClickedDropSuggestion(),
    JournalPageMessage.RequestedCloseSheet(),
  ],
} as const

const checkIsWhatTheUserSaw = Schema.decodeUnknownSync(
  Schema.Struct({
    change: Schema.Union([
      Schema.Struct({
        _tag: Schema.tag("Check"),
        asShown: Schema.Struct({
          what: Schema.Literal(entry.what),
          impact: Schema.Literal(entry.impact),
        }),
        wording: Schema.Struct({ text: Schema.Literal(wording.text) }),
      }),
      Schema.Struct({ _tag: Schema.Literals(["Suggest", "DropSuggestion"]) }),
    ]),
  }),
)

describe("JournalPage, in every order of taps and results", () => {
  it("never swaps the open sheet for one the user didn't ask for", () => {
    Story.explore(
      JournalPageNoDeps,
      {},
      {
        ...moves,
        transition: ({ before, after, message }) => {
          if (message._tag === "SucceededReadToday" && before.sheet._tag !== "None")
            assert.deepStrictEqual(after.sheet, before.sheet)
        },
      },
    )
  })

  it("never hides the warning about a change that wasn't saved", () => {
    Story.explore(
      JournalPageNoDeps,
      {},
      {
        ...moves,
        transition: ({ before, after }) => assert.isTrue(after.saveFailed || !before.saveFailed),
      },
    )
  })

  it("never drops an unsaved bullet without asking first", () => {
    Story.explore(
      JournalPageNoDeps,
      {},
      {
        ...bulletMoves,
        transition: ({ before, after, message }) => {
          if (before.sheet._tag !== "Bullet" || !before.sheet.unsaved) return
          if (after.sheet._tag === "Bullet") return
          const discarded = message._tag === "ClickedDiscardBullet" && before.sheet.leaving !== "no"
          assert.isTrue(discarded || message._tag === "CheckedBullet")
        },
      },
    )
  })

  it("only saves a check when the user asks for it, with the notes they saw", () => {
    Story.explore(
      JournalPageNoDeps,
      {},
      {
        ...bulletMoves,
        invariant: ({ pending }) => {
          for (const { command } of pending)
            if (command.name === SaveChange.key) checkIsWhatTheUserSaw(command.args)
        },
      },
    )
  })

  it("asks Claude about each entry once, one group at a time, and never after Stop", () => {
    const entries = Array.makeBy(entriesPerRequest * 2 + 1, (index) =>
      logged(AccomplishmentId.make(String(index)), notes),
    )
    Story.explore(
      JournalPageNoDeps,
      {},
      {
        messages: [
          JournalPageMessage.ClickedWriteAll({ entries }),
          JournalPageMessage.ClickedStopWriting(),
          JournalPageMessage.ClickedBullet({ entry: entries[0] }),
          JournalPageMessage.CheckedBullet({ wording }),
        ],
        commands: [
          [
            AskClaude,
            { success: ({ asks }) => [asks.map(() => written)], error: ["busy", "noConnection"] },
          ],
          [SaveChange, { success: [] }],
        ],
        depth: 7,
        transition: ({ before, after, message }) => {
          if (message._tag !== "SucceededWriting") return
          assert.deepStrictEqual([...after.batch.now, ...after.batch.later], before.batch.later)
        },
        invariant: ({ model, pending }) => {
          const asking = pending.filter(({ command }) => command.name === AskClaude.key)
          assert.lengthOf(asking, model.batch.now.length > 0 ? 1 : 0)
          assert.isAtMost(model.batch.now.length, entriesPerRequest)
        },
      },
    )
  })

  it("shows Claude’s bullet in the open sheet unless the user is writing there", () => {
    Story.explore(
      JournalPageNoDeps,
      {},
      {
        messages: [
          JournalPageMessage.ClickedWriteAll({ entries: [entry] }),
          JournalPageMessage.ClickedBullet({ entry }),
          JournalPageMessage.ChangedBullet({ unsaved: true }),
        ],
        commands: [
          [AskClaude, { success: [[written]] }],
          [SaveChange, { success: [] }],
        ],
        depth: 5,
        transition: ({ before, after, message }) => {
          if (message._tag !== "SucceededWriting" || before.sheet._tag !== "Bullet") return
          if (after.sheet._tag !== "Bullet") throw new Error("The sheet closed")
          if (before.sheet.unsaved) assert.deepStrictEqual(after.sheet, before.sheet)
          else assert.strictEqual(after.sheet.entry.suggestion?.text, written.text)
        },
      },
    )
  })
})
