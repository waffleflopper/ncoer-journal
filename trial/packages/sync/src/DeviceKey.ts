import { Context, Effect, Layer, Schema } from "effect"
import { EventLog, EventLogEncryption } from "effect/eventlog"
import { KeyValueStore } from "effect/persistence"

const storageKey = "ncoer:sync-key"

export class UnreadableDeviceKey extends Schema.TaggedError<
  UnreadableDeviceKey,
  { readonly brand: unique symbol }
>()("UnreadableDeviceKey", { cause: Schema.Defect() }) {}

const parse = (text: string) =>
  Effect.try({
    try: () => EventLog.decodeIdentityString(text.trim()),
    catch: (cause) => new UnreadableDeviceKey({ cause }),
  })

const loadOrCreate = Effect.gen(function* () {
  const store = yield* KeyValueStore.KeyValueStore
  const saved = yield* store.get(storageKey)
  if (saved !== undefined) return yield* parse(saved)
  const identity = yield* EventLog.makeIdentity
  yield* store.set(storageKey, EventLog.encodeIdentityString(identity))
  return identity
})

export const layerIdentity = Layer.effect(EventLog.Identity, loadOrCreate).pipe(
  Layer.provide(EventLogEncryption.layerSubtle),
)

export class DeviceKey extends Context.Service<
  DeviceKey,
  {
    readonly text: string
    readonly replace: (
      text: string,
    ) => Effect.Effect<void, UnreadableDeviceKey | KeyValueStore.KeyValueStoreError>
  }
>()("ncoer/sync/DeviceKey") {
  static readonly layer = Layer.effect(
    DeviceKey,
    Effect.gen(function* () {
      const identity = yield* EventLog.Identity
      const store = yield* KeyValueStore.KeyValueStore
      return DeviceKey.of({
        text: EventLog.encodeIdentityString(identity),
        replace: (text) =>
          Effect.flatMap(parse(text), (next) =>
            store.set(storageKey, EventLog.encodeIdentityString(next)),
          ),
      })
    }),
  )
}
