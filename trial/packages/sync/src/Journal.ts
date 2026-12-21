import { Layer } from "effect"
import { EventJournal, EventLog, EventLogMessage } from "effect/eventlog"
import { Accomplishments, layerJournalLog } from "./Accomplishments.ts"
import { Connection, layerSync } from "./Connection.ts"
import { DeviceKey, layerIdentity } from "./DeviceKey.ts"

const layerStore = Layer.effect(
  EventJournal.EventJournal,
  EventJournal.makeIndexedDb({ database: "ncoer-journal" }),
)

export const layerJournal = Layer.mergeAll(Accomplishments.layer, DeviceKey.layer, layerSync).pipe(
  Layer.provideMerge(Connection.layer),
  Layer.provide(layerJournalLog),
  Layer.provide([
    layerStore,
    layerIdentity,
    Layer.succeed(EventLog.CurrentStoreId, EventLogMessage.StoreId.make("journal")),
  ]),
)
