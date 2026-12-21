import { assert, describe, it } from "@effect/vitest"
import { Effect, Scheduler } from "effect"
import { vi } from "vitest"
import { openStore } from "./Journal.ts"

class OpenRequest {
  readyState = "pending"
  onsuccess: (() => void) | undefined
  readonly result = { close: () => undefined }
}

describe("openStore", () => {
  it.effect("listens for the database before the browser can start creating it", () =>
    Effect.gen(function* () {
      const listening: Array<boolean> = []
      const open = () => {
        const request = new OpenRequest()
        queueMicrotask(() => {
          listening.push(request.onsuccess !== undefined)
          request.readyState = "done"
          request.onsuccess?.()
        })
        return request
      }
      vi.stubGlobal("indexedDB", { open })
      yield* Effect.addFinalizer(() => Effect.sync(() => vi.unstubAllGlobals()))

      for (let steps = 1; steps <= 20; steps++)
        yield* openStore.pipe(
          Effect.scoped,
          Effect.provideService(Scheduler.MaxOpsBeforeYield, steps),
        )
      assert.deepStrictEqual(new Set(listening), new Set([true]))
    }),
  )
})
