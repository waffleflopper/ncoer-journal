import { assert, describe, it } from "@effect/vitest"
import { AccomplishmentId, logged } from "@ncoer/domain/Accomplishment"
import { Day } from "@ncoer/domain/Day"
import { Story } from "effect/ui/testing"
import { JournalPageMessage, JournalPageNoDeps, ReadToday, SaveChange } from "./JournalPage.ts"

const today = Day.make("2026-12-20")
const entry = logged(AccomplishmentId.make("a"), {
  what: "Ran a range",
  impact: "",
  date: Day.make("2026-11-02"),
})
const wording = { text: "o ran a range", block: "leads" } as const
const notes = { what: "Ran the range", impact: "", date: today }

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
    JournalPageMessage.RequestedCloseSheet(),
  ],
} as const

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
            if (command.name === SaveChange.name)
              assert.deepStrictEqual(command.args, {
                change: { _tag: "Check", asShown: entry, wording },
              })
        },
      },
    )
  })
})
