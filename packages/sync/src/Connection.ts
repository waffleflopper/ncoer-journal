import { Config, Context, Effect, Layer, Option, Schema, SubscriptionRef } from "effect"
import { Signature } from "effect/crypto"
import { EventLog, EventLogRemote } from "effect/eventlog"
import { RpcClient, RpcSerialization } from "effect/rpc"
import { Socket } from "effect/socket"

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

// WHY: Effect 4.2.1 pauses between checking for an open socket and listening for "open". One that
// opens in that pause looked offline for ten seconds.
class PatientWebSocket extends globalThis.WebSocket {
  override addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions,
  ) {
    super.addEventListener(type, listener, options)
    if (type === "open" && this.readyState === globalThis.WebSocket.OPEN)
      this.dispatchEvent(new Event("open"))
  }
}

const layerWebSocket = Layer.succeed(
  Socket.WebSocketConstructor,
  (url: string) => new PatientWebSocket(url),
)

const layerRemote = (url: string) =>
  EventLogRemote.layerEncrypted.pipe(
    Layer.provide(RpcClient.layerProtocolSocket({ retryTransientErrors: true })),
    Layer.provide([
      layerHooks,
      RpcSerialization.layerSchemaBinary(),
      Socket.layerWebSocket(url).pipe(Layer.provide(layerWebSocket)),
    ]),
  )

const canSign = Effect.flatMap(Signature.Signature, (signature) =>
  signature.generateKeyPair(Signature.ed25519),
).pipe(Effect.match({ onSuccess: () => true, onFailure: () => false }))

export const layerSync = Layer.effectDiscard(
  Effect.gen(function* () {
    const server = yield* Config.option(Config.String("SERVER_URL"))
    if (Option.isNone(server)) return
    const connection = yield* Connection
    if (!(yield* canSign)) {
      yield* SubscriptionRef.set(connection, "unsupported")
      return
    }
    const { publicKey } = yield* EventLog.Identity
    yield* SubscriptionRef.set(connection, "offline")
    yield* Layer.build(
      layerRemote(`${server.value.replace(/^http/, "ws")}/sync/${encodeURIComponent(publicKey)}`),
    ).pipe(Effect.forkScoped)
  }),
)
