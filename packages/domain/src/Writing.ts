import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api"
import type { Accomplishment } from "./Accomplishment.ts"
import { BlockId } from "./Block.ts"
import { Form, Written } from "./Bullet.ts"

export const longestNote = 1500
export const longestChange = 300
export const entriesPerRequest = 6

const Note = Schema.String.check(Schema.isMaxLength(longestNote))

export const NoteToWrite = Schema.Struct({
  what: Note.check(Schema.isPattern(/\S/)),
  impact: Note,
  block: Schema.NullOr(BlockId),
  rework: Schema.NullOr(
    Schema.Struct({
      current: Note,
      change: Schema.String.check(Schema.isMaxLength(longestChange)),
    }),
  ),
})
export type NoteToWrite = typeof NoteToWrite.Type

export const WriteRequest = Schema.Struct({
  form: Form,
  notes: Schema.NonEmptyArray(NoteToWrite).check(Schema.isMaxLength(entriesPerRequest)),
})
export type WriteRequest = typeof WriteRequest.Type

export class CannotWrite extends Schema.TaggedError<
  CannotWrite,
  { readonly brand: unique symbol }
>()(
  "CannotWrite",
  { reason: Schema.Literals(["refused", "busy", "notSetUp", "failed"]) },
  { httpApiStatus: 503 },
) {}

export const WritingApi = HttpApi.make("writing").add(
  HttpApiGroup.make("bullets").add(
    HttpApiEndpoint.post("write", "/bullets", {
      payload: WriteRequest,
      success: Schema.Struct({ bullets: Schema.Array(Written) }),
      error: CannotWrite,
    }),
  ),
)

export const Rework = Schema.Struct({
  wording: Schema.Struct({ text: Schema.String, block: Schema.NullOr(BlockId) }),
  change: Schema.String,
})
export type Rework = typeof Rework.Type

type Notes = Pick<Accomplishment, "what" | "impact">

export const fitsClaude = ({ what, impact }: Notes) =>
  what.trim() !== "" && what.length <= longestNote && impact.length <= longestNote

export const noteToWrite = ({ what, impact }: Notes, rework: Rework | null): NoteToWrite => ({
  what,
  impact,
  block: rework?.wording.block ?? null,
  rework: rework === null ? null : { current: rework.wording.text, change: rework.change },
})
