import { SqliteClient } from "@effect/sql-sqlite-do"
import { DurableObject } from "cloudflare:workers"
import { Effect, Layer, ManagedRuntime, Queue } from "effect"
import { EventLogServerEncrypted, SqlEventLogServerEncrypted } from "effect/eventlog"
import { NetAddress } from "effect/net"
import { RpcSerialization, RpcServer } from "effect/rpc"
import { Socket, SocketServer } from "effect/socket"
import { bulletsHandler } from "./bullets.ts"

interface Env {
  readonly JOURNAL: DurableObjectNamespace<JournalSync>
  readonly ANTHROPIC_API_KEY?: string
  readonly ANTHROPIC_BASE_URL?: string
}

// WHY: Messages that arrive between accept() and the first listener are dropped, so accept last.
const accept = (ws: WebSocket) =>
  Effect.sync(() => {
    ws.accept()
    return ws
  })

const layerSockets = (accepted: Queue.Dequeue<WebSocket>) =>
  Layer.succeed(SocketServer.SocketServer, {
    address: NetAddress.unixPathAddress("durable-object"),
    run: (handler) =>
      Queue.take(accepted).pipe(
        Effect.flatMap((ws) => Socket.fromWebSocket(accept(ws), { disableReconnects: true })),
        Effect.flatMap((socket) => Effect.forkChild(Effect.ignoreCause(handler(socket)))),
        Effect.forever,
      ),
  })

const layerServer = (storage: DurableObjectStorage, accepted: Queue.Dequeue<WebSocket>) =>
  EventLogServerEncrypted.layer.pipe(
    Layer.provide(RpcServer.layerProtocolSocketServer),
    Layer.provide([
      layerSockets(accepted),
      RpcSerialization.layerSchemaBinary(),
      SqlEventLogServerEncrypted.layerStorageSubtle(),
    ]),
    Layer.provide(SqliteClient.layer({ db: storage.sql, storage })),
  )

export class JournalSync extends DurableObject<Env> {
  readonly #accepted = Effect.runSync(Queue.unbounded<WebSocket>())
  readonly #runtime = ManagedRuntime.make(layerServer(this.ctx.storage, this.#accepted))

  override async fetch(): Promise<Response> {
    await this.#runtime.context()
    const { 0: client, 1: server } = new WebSocketPair()
    Queue.offerUnsafe(this.#accepted, server)
    return new Response(null, { status: 101, webSocket: client })
  }
}

let writeBullets: ReturnType<typeof bulletsHandler> | undefined

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (pathname === "/bullets") {
      writeBullets ??= bulletsHandler({
        apiKey: env.ANTHROPIC_API_KEY,
        baseURL: env.ANTHROPIC_BASE_URL,
      })
      return writeBullets(request)
    }
    const path = /^\/sync\/([^/]{1,200})$/.exec(pathname)
    const publicKey = path?.[1]
    if (publicKey === undefined) return new Response("Not found", { status: 404 })
    if (request.headers.get("Upgrade") !== "websocket")
      return new Response("Expected a WebSocket", { status: 426 })
    return env.JOURNAL.getByName(decodeURIComponent(publicKey)).fetch(request)
  },
} satisfies ExportedHandler<Env>
