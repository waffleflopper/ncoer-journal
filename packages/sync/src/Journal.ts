import { Effect, Layer, Schedule, Scheduler } from "effect"
import { SecureRandom, Signature } from "effect/crypto"
import { EventJournal, EventLog, EventLogMessage } from "effect/eventlog"
import { Accomplishments, layerJournalLog } from "./Accomplishments.ts"
import { Connection, layerSync } from "./Connection.ts"
import { DeviceKey, layerIdentity } from "./DeviceKey.ts"

// WHY: Browsers, Safari above all, can refuse storage for a moment. Opening it again is safe.
const openAgain = Schedule.exponential("100 millis").pipe(Schedule.upTo({ times: 4 }))

// WHY: Effect 4.2.1 can pause between asking for the database and listening for the answer. A browser
// that starts creating it in that pause looked ready too soon, and a new journal didn't open.
export const openStore = EventJournal.makeIndexedDb({ database: "ncoer-journal" }).pipe(
  Effect.provideService(Scheduler.PreventSchedulerYield, true),
  Effect.retry(openAgain),
)

const layerStore = Layer.effect(EventJournal.EventJournal, openStore)

export const layerJournal = Layer.mergeAll(Accomplishments.layer, DeviceKey.layer, layerSync).pipe(
  Layer.provideMerge(Connection.layer),
  Layer.provide(layerJournalLog),
  Layer.provide([
    layerStore,
    layerIdentity,
    Signature.layerWebCrypto.pipe(Layer.provide(SecureRandom.layerWebCrypto)),
    Layer.succeed(EventLog.CurrentStoreId, EventLogMessage.StoreId.make("journal")),
  ]),
  Layer.tapCause((cause) => Effect.logError("The journal didn't open", cause)),
)
