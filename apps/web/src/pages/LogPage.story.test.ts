import { assert, describe, it } from "@effect/vitest"
import { AccomplishmentId, logged } from "@ncoer/domain/Accomplishment"
import { Day } from "@ncoer/domain/Day"
import { Story } from "effect/ui/testing"
import { LogPageMessage, LogPageNoDeps, ReadToday, SaveChange } from "./LogPage.ts"

const today = Day.make("2026-12-20")
const entry = logged(AccomplishmentId.make("a"), {
  what: "Ran a range",
  impact: "",
  date: Day.make("2026-11-02"),
})
const notes = { what: "Ran the range", impact: "", date: today }

const moves = {
  messages: [
    LogPageMessage.ClickedAdd(),
    LogPageMessage.ClickedEntry({ entry }),
    LogPageMessage.ClickedDevices(),
    LogPageMessage.RequestedCloseSheet(),
    LogPageMessage.SubmittedNotes({ notes }),
    LogPageMessage.RequestedDelete(),
  ],
  commands: [
    [ReadToday, { success: () => [LogPageMessage.SucceededReadToday({ today })] }],
    [SaveChange, { success: () => [LogPageMessage.SucceededSave(), LogPageMessage.FailedSave()] }],
  ],
  depth: 7,
} as const

describe("LogPage, in every order of taps and results", () => {
  it("never swaps the open sheet for one the user didn't ask for", () => {
    Story.explore(
      LogPageNoDeps,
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
      LogPageNoDeps,
      {},
      {
        ...moves,
        transition: ({ before, after }) => assert.isTrue(after.saveFailed || !before.saveFailed),
      },
    )
  })
})
