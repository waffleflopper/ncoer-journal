import { Accomplishment } from "@ncoer/domain/Accomplishment"
import { Accomplishments } from "@ncoer/sync/Accomplishments"
import { Effect, Schema } from "effect"
import { Query } from "effect/ui"

export class ListAccomplishments extends Query.StreamService<ListAccomplishments>()(
  "accomplishments/ListAccomplishments",
  { args: {}, success: Schema.Array(Accomplishment) },
) {
  static readonly layer = this.toLayer(
    Effect.map(Accomplishments, (accomplishments) => () => accomplishments.changes),
  )
}
