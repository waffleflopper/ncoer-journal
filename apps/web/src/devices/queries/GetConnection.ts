import { Connection, ConnectionState } from "@ncoer/sync/Connection"
import { Effect, SubscriptionRef } from "effect"
import { Query } from "effect/ui"

export class GetConnection extends Query.StreamService<GetConnection>()("devices/GetConnection", {
  args: {},
  success: ConnectionState,
}) {
  static readonly layer = this.toLayer(
    Effect.map(Connection, (state) => () => SubscriptionRef.changes(state)),
  )
}
