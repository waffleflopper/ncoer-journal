import { assert, describe, it } from "@effect/vitest"
import { AccomplishmentId, logged } from "@ncoer/domain/Accomplishment"
import { suggestionFor, type Written } from "@ncoer/domain/Bullet"
import { Day } from "@ncoer/domain/Day"
import { Effect } from "effect"
import { Story } from "effect/ui/testing"
import { AskClaude } from "#bullets/commands/AskClaude"
import { BulletFormEvents, BulletFormMessage, BulletFormNoDeps } from "./BulletForm.ts"

const entry = logged(AccomplishmentId.make("a"), {
  what: "Ran a range",
  impact: "",
  date: Day.make("2026-12-20"),
})
const written: Written = {
  text: "o led a range",
  block: "leads",
  alsoFits: "develops",
  why: "You led.",
  missing: "",
}
const props = { entry, form: "9-2", asking: false, inBatch: false } as const
const suggested = { ...props, entry: { ...entry, suggestion: suggestionFor(written, entry) } }

describe("BulletForm", () => {
  it("only hands over a bullet when the user presses Use this bullet", () => {
    Story.explore(BulletFormNoDeps, suggested, {
      messages: [
        BulletFormMessage.ClickedChange({ change: "Make it shorter" }),
        BulletFormMessage.ClickedStop(),
        BulletFormMessage.UpdatedText({ value: "o ran a range" }),
        BulletFormMessage.ClickedGoBack(),
        BulletFormMessage.ClickedDrop(),
      ],
      commands: [[AskClaude, { success: [[written]], error: ["busy"] }]],
      depth: 6,
      invariant: ({ emitted }) => assert.isFalse(emitted.some(({ _tag }) => _tag === "Checked")),
    })
  })

  it.effect("sends the wording on screen and the change asked for", () =>
    Effect.gen(function* () {
      const story = yield* Story.make(BulletFormNoDeps, suggested)
      story.send(BulletFormMessage.UpdatedText({ value: "o ran a big range" }))
      story.emitted(BulletFormEvents.Changed({ unsaved: true }))
      story.send(BulletFormMessage.UpdatedChange({ value: " Less bragging " }))
      story.send(BulletFormMessage.SubmittedChange())
      const [asked] = story.current.pending
      assert.deepStrictEqual(asked?.command.args, {
        form: "9-2",
        asks: [
          {
            entry: suggested.entry,
            rework: {
              wording: { text: "o ran a big range", block: "leads" },
              change: "Less bragging",
            },
          },
        ],
      })
      story.fail(AskClaude, "busy")
      assert.strictEqual(story.model.problem, "busy")
      assert.strictEqual(story.model.change, "Less bragging")
    }),
  )

  it.effect("keeps the user’s own wording one press away when Claude’s arrives", () =>
    Effect.gen(function* () {
      const story = yield* Story.make(BulletFormNoDeps, props)
      story.send(BulletFormMessage.ClickedStart())
      story.emitted(BulletFormEvents.Changed({ unsaved: true }))
      story.send(BulletFormMessage.UpdatedText({ value: "o my own words" }))
      story.emitted(BulletFormEvents.Changed({ unsaved: true }))
      story.props(suggested)
      assert.strictEqual(story.model.draft.text, written.text)
      story.send(BulletFormMessage.ClickedGoBack())
      assert.strictEqual(story.model.draft.text, "o my own words")
      story.emitted(BulletFormEvents.Changed({ unsaved: true }))
    }),
  )
})
