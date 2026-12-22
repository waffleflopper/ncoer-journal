import { WritingApi } from "@ncoer/domain/Writing"
import { Effect, Layer } from "effect"
import { HttpRouter, HttpServer } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import { Claude, type ClaudeOptions } from "./Claude.ts"

const layerBullets = HttpApiBuilder.group(WritingApi, "bullets", (handlers) =>
  Effect.gen(function* () {
    const claude = yield* Claude
    return handlers.handle("write", ({ payload }) =>
      Effect.map(claude.write(payload), (bullets) => ({ bullets })),
    )
  }),
)

const allowedOrigins = [
  "http://127.0.0.1:46173",
  "http://localhost:5173",
  "https://localhost",
  "app://journal",
]

// LIMIT: Anyone who can reach this can spend Robert's Claude money, so it must not go online
// before login and a limit per person exist. Origins only stop other websites.
export const bulletsHandler = (options: ClaudeOptions) =>
  HttpRouter.toWebHandler(
    HttpApiBuilder.layer(WritingApi).pipe(
      Layer.provide(layerBullets),
      Layer.provide(Claude.layer(options)),
      Layer.provideMerge(HttpRouter.cors({ allowedOrigins })),
      Layer.provide(HttpServer.layerServices),
    ),
    { disableLogger: true },
  ).handler
