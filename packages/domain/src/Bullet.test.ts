import { assert, describe, it } from "@effect/vitest"
import { Option } from "effect"
import {
  type Bulleted,
  bulletTips,
  shareable,
  stageOf,
  startBullet,
  type Suggestion,
} from "./Bullet.ts"
import { strayNumbers } from "./numbers.ts"

const notes = { what: "Ran the range", impact: "" }
const unwritten: Bulleted = { ...notes, suggestion: null, checked: null }
const suggestion: Suggestion = {
  ...notes,
  text: "o ran the range",
  block: "leads",
  alsoFits: null,
  why: "",
  missing: "",
}
const checked: Bulleted = {
  ...unwritten,
  checked: { ...notes, text: "o ran the range", block: "leads" },
}

describe("what can be shared", () => {
  it("shares only wording checked against the notes as they are now", () => {
    assert.deepStrictEqual(
      shareable(checked),
      Option.some({ text: "o ran the range", block: "leads" }),
    )
    for (const held of [
      unwritten,
      { ...unwritten, suggestion },
      { ...checked, suggestion },
      { ...checked, what: "Helped at the range" },
      { ...checked, impact: "Qualified 40" },
    ])
      assert.deepStrictEqual(shareable(held), Option.none())
  })

  it("says why a bullet is held back", () => {
    assert.strictEqual(stageOf(unwritten), "unwritten")
    assert.strictEqual(stageOf({ ...unwritten, suggestion }), "suggested")
    assert.strictEqual(stageOf({ ...checked, impact: "Qualified 40" }), "changed")
  })

  it("drops a suggestion written from notes that have changed", () => {
    assert.strictEqual(stageOf({ ...unwritten, suggestion, what: "Helped" }), "unwritten")
  })
})

describe("wording", () => {
  it("starts a bullet from the notes in the style of the form", () => {
    const range = { what: "I ran the range for 42 Soldiers.", impact: "Qualified 40 " }
    assert.strictEqual(startBullet(range, "9-2"), "o ran the range for 42 Soldiers; qualified 40")
    assert.strictEqual(
      startBullet({ what: "NCOIC of the arms room", impact: "" }, "9-1"),
      "o NCOIC of the arms room",
    )
    assert.strictEqual(startBullet(range, "9-3"), "Ran the range for 42 Soldiers. Qualified 40.")
  })

  it("finds numbers that aren't in the notes, however they are written", () => {
    const cases: ReadonlyArray<[string, string, ReadonlyArray<string>]> = [
      ["o trained 40 of 42 Soldiers", "trained forty people out of forty-two", []],
      ["o saved $2,100 and 3 hours", "saved 2100 bucks", ["3"]],
      ["o coached two Soldiers", "coached a couple of guys", []],
      ["o coached five Soldiers", "coached some guys", ["5"]],
      ["o saved 1 hour a week", "saves us like an hour a week", []],
      ["o built a tracker", "made the tracker", []],
    ]
    for (const [text, from, stray] of cases) assert.deepStrictEqual(strayNumbers(text, from), stray)
  })

  it("points out made-up numbers and format problems", () => {
    const tips = (text: string, what: string, form: "9-1" | "9-2" | "9-3") =>
      bulletTips(text, { what, impact: "" }, form).length
    assert.strictEqual(tips("o ran the range for 42 Soldiers", "ran the range for 42", "9-2"), 0)
    assert.strictEqual(tips("Ran the range for 50 Soldiers", "ran the range for 42", "9-2"), 2)
    assert.strictEqual(tips("Ran the range.", "ran the range", "9-3"), 0)
    assert.strictEqual(tips("o ran the range.", "ran the range", "9-3"), 1)
    assert.strictEqual(tips(`o ${"ran ".repeat(60)}`, "ran", "9-1"), 1)
    assert.strictEqual(tips("  ", "ran", "9-1"), 0)
  })
})
