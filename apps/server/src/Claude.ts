import Anthropic from "@anthropic-ai/sdk"
import { betaStandardSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/beta/standard-schema"
import type { Written } from "@ncoer/domain/Bullet"
import { CannotWrite, type WriteRequest } from "@ncoer/domain/Writing"
import { Context, Effect, Layer, Schema } from "effect"
import { instructions, notesAsText, readReply, Reply } from "./prompt.ts"

export interface ClaudeOptions {
  readonly apiKey: string | undefined
  readonly baseURL?: string | undefined
  readonly fetch?: typeof fetch | undefined
}

const replyFormat = betaStandardSchemaOutputFormat(
  Schema.toStandardSchemaV1(Schema.toStandardJSONSchemaV1(Reply)),
)
const readText = Schema.decodeUnknownEffect(Schema.fromJsonString(Reply))

const reasonFor = (error: unknown): CannotWrite["reason"] => {
  if (error instanceof Anthropic.AuthenticationError) return "notSetUp"
  if (error instanceof Anthropic.PermissionDeniedError) return "notSetUp"
  if (error instanceof Anthropic.RateLimitError) return "busy"
  if (error instanceof Anthropic.APIError && error.status === 529) return "busy"
  return "failed"
}

const cannot = (reason: CannotWrite["reason"]) => new CannotWrite({ reason })

export class Claude extends Context.Service<
  Claude,
  {
    readonly write: (request: WriteRequest) => Effect.Effect<ReadonlyArray<Written>, CannotWrite>
  }
>()("ncoer/server/Claude") {
  static readonly layer = ({ apiKey, ...options }: ClaudeOptions) =>
    Layer.sync(Claude, () => {
      if (apiKey === undefined || apiKey === "")
        return { write: () => Effect.fail(cannot("notSetUp")) }
      const client = new Anthropic({ apiKey, ...options, timeout: 90_000, maxRetries: 1 })
      const write = Effect.fnUntraced(function* ({ form, notes }: WriteRequest) {
        const reply = yield* Effect.tryPromise({
          try: (signal) =>
            client.beta.messages.create(
              {
                model: "claude-opus-5-6",
                max_tokens: 16_000,
                // WHY: If a safety filter wrongly declines a note, another Claude model answers.
                betas: ["server-side-fallback-2026-07-01"],
                fallbacks: "default",
                system: instructions(form),
                messages: [{ role: "user", content: notesAsText(notes) }],
                output_config: {
                  effort: "medium",
                  format: { type: "json_schema", schema: replyFormat.schema },
                },
              },
              { signal },
            ),
          catch: (error) => cannot(reasonFor(error)),
        })
        if (reply.stop_reason === "refusal") return yield* cannot("refused")
        const text = reply.content.flatMap((part) => (part.type === "text" ? [part.text] : []))
        const comments = yield* readText(text.join("")).pipe(
          Effect.mapError(() => cannot("failed")),
        )
        return yield* Effect.fromOption(readReply(comments, notes, form)).pipe(
          Effect.mapError(() => cannot("failed")),
        )
      })
      return {
        // WHY: The log gets the kind of failure and never the notes, which may name Soldiers.
        write: (request) =>
          Effect.tapError(write(request), ({ reason }) =>
            Effect.logWarning(`Writing bullets failed: ${reason}`),
          ),
      }
    })
}
