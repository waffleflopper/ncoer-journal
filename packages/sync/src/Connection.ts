import { BrowserSocket } from "@effect/platform-browser"
import { Config, Context, Effect, Layer, Option, Schema, SubscriptionRef } from "effect"
import { Signature } from "effect/crypto"
import { EventLog, EventLogRemote } from "effect/eventlog"
import { RpcClient, RpcSerialization } from "effect/rpc"

export const ConnectionState = Schema.Literals(["off", "offline", "online", "unsupported"])
export type ConnectionState = typeof ConnectionState.Type

export class Connection extends Context.Service<
  Connection,
  SubscriptionRef.SubscriptionRef<ConnectionState>
>()("ncoer/sync/Connection") {
  static readonly layer = Layer.effect(Connection, SubscriptionRef.make<ConnectionState>("off"))
}

const layerHooks = Layer.effect(
  RpcClient.ConnectionHooks,
  Effect.map(Connection, (state) => ({
    onConnect: SubscriptionRef.set(state, "online"),
    onDisconnect: SubscriptionRef.set(state, "offline"),
  })),
)

const layerRemote = (url: string) =>
  EventLogRemote.layerEncrypted.pipe(
    Layer.provide(RpcClient.layerProtocolSocket({ retryTransientErrors: true })),
    Layer.provide([
      layerHooks,
      RpcSerialization.layerSchemaBinary(),
      BrowserSocket.layerWebSocket(url),
    ]),
  )

const canSign = Effect.flatMap(Signature.Signature, (signature) =>
  signature.generateKeyPair(Signature.ed25519),
).pipe(Effect.match({ onSuccess: () => true, onFailure: () => false }))

export const layerSync = Layer.effectDiscard(
  Effect.gen(function* () {
    const server = yield* Config.option(Config.String("SYNC_URL"))
    if (Option.isNone(server)) return
    const connection = yield* Connection
    if (!(yield* canSign)) {
      yield* SubscriptionRef.set(connection, "unsupported")
      return
    }
    const { publicKey } = yield* EventLog.Identity
    yield* SubscriptionRef.set(connection, "offline")
    yield* Layer.build(layerRemote(`${server.value}/sync/${encodeURIComponent(publicKey)}`)).pipe(
      Effect.forkScoped,
    )
  }),
)
