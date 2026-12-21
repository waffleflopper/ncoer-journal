import { Accomplishment } from "@ncoer/domain/Accomplishment"
import { Form, Written } from "@ncoer/domain/Bullet"
import { CannotWrite, noteToWrite, Rework, WritingApi } from "@ncoer/domain/Writing"
import { Array, Config, Effect, Layer, Option, Schema } from "effect"
import { FetchHttpClient } from "effect/http"
import { HttpApiClient } from "effect/http-api"
import { Command } from "effect/ui"

export const WritingProblem = Schema.Literals([
  ...CannotWrite.fields.reason.literals,
  "noConnection",
])
export type WritingProblem = typeof WritingProblem.Type

const Ask = Schema.Struct({ entry: Accomplishment, rework: Schema.NullOr(Rework) })

export class AskClaude extends Command.Service<AskClaude>()("bullets/AskClaude", {
  args: { form: Form, asks: Schema.NonEmptyArray(Ask) },
  success: Schema.Array(Written),
  error: WritingProblem,
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const server = yield* Config.option(Config.String("SERVER_URL")).pipe(Effect.orDie)
      const client = yield* HttpApiClient.make(WritingApi, {
        baseUrl: Option.getOrUndefined(server),
      })
      return ({ form, asks }) => {
        if (Option.isNone(server)) return Effect.fail("notSetUp" as const)
        return client.bullets
          .write({
            payload: {
              form,
              notes: Array.map(asks, ({ entry, rework }) => noteToWrite(entry, rework)),
            },
          })
          .pipe(
            Effect.map(({ bullets }) => bullets),
            Effect.timeout("4 minutes"),
            Effect.filterOrFail(
              (bullets) => bullets.length === asks.length,
              () => "failed" as const,
            ),
            Effect.mapError((error): WritingProblem => {
              if (error === "failed") return error
              if (error._tag === "CannotWrite") return error.reason
              const unreachable =
                error._tag === "HttpClientError" && error.reason._tag === "TransportError"
              return unreachable ? "noConnection" : "failed"
            }),
          )
      }
    }),
  ).pipe(Layer.provide(FetchHttpClient.layer))
}
