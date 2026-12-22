import { Equal, Option, Schema } from "effect"
import { BlockId } from "./Block.ts"
import { strayNumbers } from "./numbers.ts"

export const Form = Schema.Literals(["9-1", "9-2", "9-3"])
export type Form = typeof Form.Type

const NotesUsed = { what: Schema.String, impact: Schema.String }

export const Written = Schema.Struct({
  text: Schema.String,
  block: BlockId,
  alsoFits: Schema.NullOr(BlockId),
  why: Schema.String,
  missing: Schema.String,
})
export type Written = typeof Written.Type

export const Suggestion = Schema.Struct({ ...Written.fields, ...NotesUsed })
export type Suggestion = typeof Suggestion.Type

// WHY: The wording and the notes it was checked against are one value, so two devices that
// disagree can't blend into a check nobody made. models/bullets.qnt proves it.
export const Checked = Schema.Struct({ text: Schema.String, block: BlockId, ...NotesUsed })
export type Checked = typeof Checked.Type

export const Wording = Schema.Struct({ text: Schema.String, block: BlockId })
export type Wording = typeof Wording.Type

export interface Bulleted {
  readonly what: string
  readonly impact: string
  readonly suggestion: Suggestion | null
  readonly checked: Checked | null
}

type Notes = Pick<Bulleted, "what" | "impact">

const sameNotes = (a: Notes, b: Notes) => a.what === b.what && a.impact === b.impact

export const freshSuggestion = (entry: Bulleted): Option.Option<Suggestion> =>
  Option.filter(Option.fromNullOr(entry.suggestion), (suggestion) => sameNotes(suggestion, entry))

export const suggestionFor = (
  { text, block, alsoFits, why, missing }: Written,
  { what, impact }: Notes,
): Suggestion => ({ text, block, alsoFits, why, missing, what, impact })

export const sameBullet = (a: Bulleted, b: Bulleted) =>
  sameNotes(a, b) && Equal.equals(a.suggestion, b.suggestion) && Equal.equals(a.checked, b.checked)

export type Stage = "unwritten" | "suggested" | "changed" | "ready"

export const stageOf = (entry: Bulleted): Stage => {
  if (Option.isSome(freshSuggestion(entry))) return "suggested"
  if (entry.checked === null) return "unwritten"
  return sameNotes(entry.checked, entry) ? "ready" : "changed"
}

export const shareable = (entry: Bulleted): Option.Option<Wording> =>
  stageOf(entry) === "ready"
    ? Option.map(Option.fromNullOr(entry.checked), ({ text, block }) => ({ text, block }))
    : Option.none()

export const wordingOf = (entry: Bulleted): Option.Option<Wording> =>
  Option.map(
    Option.orElse(freshSuggestion(entry), () => Option.fromNullOr(entry.checked)),
    ({ text, block }) => ({ text, block }),
  )

const tidy = (text: string) =>
  text
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.;,]+$/, "")
    .replace(/^(I|we)\s+(?=[a-z])/i, "")

// WHY: Leaves acronyms such as NCOIC and names such as M4 alone.
const lowerFirst = (text: string) =>
  /^[A-Z]([a-z]|\s)/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text
const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

export const startBullet = (notes: Notes, form: Form): string => {
  const parts = [tidy(notes.what), tidy(notes.impact)].filter((part) => part !== "")
  return form === "9-3"
    ? parts.map((part) => `${upperFirst(part)}.`).join(" ")
    : `o ${parts.map(lowerFirst).join("; ")}`
}

// LIMIT: The form's real line length depends on its font, so this only prompts a look.
const longBullet = 200

export const bulletTips = (text: string, notes: Notes, form: Form): ReadonlyArray<string> => {
  if (text.trim() === "") return []
  const stray = strayNumbers(text, `${notes.what}\n${notes.impact}`).map(
    (number) => `Check “${number}”. It isn’t in what you wrote.`,
  )
  const startsWithO = /^o\s/.test(text)
  if (form === "9-3")
    return startsWithO
      ? [...stray, "The SGM and CSM form uses sentences, so leave off the “o”."]
      : stray
  return [
    ...stray,
    ...(startsWithO ? [] : ["Start the bullet with a small “o”."]),
    ...(text.length > longBullet
      ? ["Probably over two lines on the form. One line is best, two is the limit."]
      : []),
  ]
}
