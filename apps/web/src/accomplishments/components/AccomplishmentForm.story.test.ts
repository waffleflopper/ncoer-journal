import { assert, describe, it } from "@effect/vitest"
import { Day } from "@ncoer/domain/Day"
import { Effect } from "effect"
import { Story } from "effect/ui/testing"
import {
  AccomplishmentForm,
  AccomplishmentFormEvents,
  AccomplishmentFormMessage,
} from "./AccomplishmentForm.ts"

const date = Day.make("2026-12-20")
const props = { saved: false, initial: { what: "", impact: "", date } }

describe("AccomplishmentForm", () => {
  it.effect("refuses to log nothing", () =>
    Effect.gen(function* () {
      const story = yield* Story.make(AccomplishmentForm, props)
      story.send(AccomplishmentFormMessage.UpdatedField({ name: "what", value: "   " }))
      story.send(AccomplishmentFormMessage.SubmittedForm())
      assert.deepStrictEqual(story.current.emitted, [])
    }),
  )

  it.effect("hands over trimmed notes", () =>
    Effect.gen(function* () {
      const story = yield* Story.make(AccomplishmentForm, props)
      story.send(AccomplishmentFormMessage.UpdatedField({ name: "what", value: " Ran a range " }))
      story.send(AccomplishmentFormMessage.SubmittedForm())
      story.emitted(
        AccomplishmentFormEvents.Submitted({ notes: { what: "Ran a range", impact: "", date } }),
      )
    }),
  )
})
