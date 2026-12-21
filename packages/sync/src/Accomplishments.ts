import {
  type Accomplishment,
  type AccomplishmentId,
  type AccomplishmentNotes,
  changedNotes,
  newestFirst,
} from "@ncoer/domain/Accomplishment"
import { sameBullet, suggestionFor, type Wording, type Written } from "@ncoer/domain/Bullet"
import { Context, Effect, Layer, PubSub, Ref, Stream, SubscriptionRef } from "effect"
import { EventJournal, EventLog, EventRow } from "effect/eventlog"
import { AccomplishmentRow, JournalEvents, JournalSchema } from "./Events.ts"

type Rows = ReadonlyMap<AccomplishmentId, Accomplishment>

class AccomplishmentRows extends Context.Service<
  AccomplishmentRows,
  {
    readonly saved: SubscriptionRef.SubscriptionRef<Rows>
    readonly draft: Ref.Ref<Map<AccomplishmentId, Accomplishment>>
  }
>()("ncoer/sync/AccomplishmentRows") {
  static readonly layer = Layer.effect(
    AccomplishmentRows,
    Effect.all(
      { saved: SubscriptionRef.make<Rows>(new Map()), draft: Ref.make(new Map()) },
      { concurrency: 1 },
    ),
  )
}

const StartEmpty = Context.Reference("ncoer/sync/StartEmpty", { defaultValue: () => false })

const layerTransaction = Layer.effect(
  EventLog.HandlerTransaction,
  Effect.map(
    AccomplishmentRows,
    ({ saved, draft }) =>
      (batch) =>
        Effect.gen(function* () {
          yield* Ref.set(
            draft,
            new Map((yield* StartEmpty) ? [] : yield* SubscriptionRef.get(saved)),
          )
          const result = yield* batch
          yield* SubscriptionRef.set(saved, yield* Ref.get(draft))
          return result
        }),
  ),
)

const Handlers = EventLog.group(JournalEvents, (handlers) =>
  Effect.gen(function* () {
    const { draft } = yield* AccomplishmentRows
    return handlers.handle(
      AccomplishmentRow.tag,
      EventRow.handler(AccomplishmentRow, {
        set: (row) => Effect.map(Ref.get(draft), (rows) => rows.set(row.id, row)),
        patch: (id, fields) =>
          Effect.map(Ref.get(draft), (rows) => {
            const row = rows.get(id)
            if (row !== undefined) rows.set(id, { ...row, ...fields })
          }),
        remove: (id) => Effect.map(Ref.get(draft), (rows) => rows.delete(id)),
      }),
    )
  }),
)

export const rebuild = EventLog.EventLog.use((log) => log.replay()).pipe(
  Effect.provideService(StartEmpty, true),
)

const layerRows = Layer.effectDiscard(
  Effect.gen(function* () {
    const { externalChanges } = yield* EventJournal.EventJournal
    const otherTabs = externalChanges === undefined ? undefined : yield* externalChanges
    yield* rebuild
    if (otherTabs === undefined) return
    yield* PubSub.takeAll(otherTabs).pipe(
      Effect.andThen(rebuild),
      Effect.catchCause(Effect.logError),
      Effect.forever,
      Effect.forkScoped,
    )
  }),
)

export const layerJournalLog = layerRows.pipe(
  Layer.provideMerge(
    EventLog.layer(
      JournalSchema,
      Layer.merge(Handlers, EventRow.compaction(JournalEvents, AccomplishmentRow)),
    ),
  ),
  Layer.provide(layerTransaction),
  Layer.provideMerge(AccomplishmentRows.layer),
)

export class Accomplishments extends Context.Service<
  Accomplishments,
  {
    readonly changes: Stream.Stream<ReadonlyArray<Accomplishment>>
    readonly add: (row: Accomplishment) => Effect.Effect<void, EventJournal.EventJournalError>
    readonly edit: (
      before: Accomplishment,
      after: AccomplishmentNotes,
    ) => Effect.Effect<void, EventJournal.EventJournalError>
    readonly remove: (id: AccomplishmentId) => Effect.Effect<void, EventJournal.EventJournalError>
    readonly suggest: (
      asked: Accomplishment,
      written: Written,
    ) => Effect.Effect<void, EventJournal.EventJournalError>
    readonly dropSuggestion: (
      id: AccomplishmentId,
    ) => Effect.Effect<void, EventJournal.EventJournalError>
    readonly check: (
      asShown: Accomplishment,
      wording: Wording,
    ) => Effect.Effect<void, EventJournal.EventJournalError>
    readonly star: (
      id: AccomplishmentId,
      starred: boolean,
    ) => Effect.Effect<void, EventJournal.EventJournalError>
  }
>()("ncoer/sync/Accomplishments") {
  static readonly layer = Layer.effect(
    Accomplishments,
    Effect.gen(function* () {
      const log = yield* EventLog.EventLog
      const { saved } = yield* AccomplishmentRows
      const patch = (...change: Parameters<typeof AccomplishmentRow.patch>) =>
        log.write({ schema: JournalSchema, ...AccomplishmentRow.patch(...change) })
      return Accomplishments.of({
        changes: SubscriptionRef.changes(saved).pipe(
          Stream.map((current) => newestFirst(current.values())),
        ),
        add: (row) => log.write({ schema: JournalSchema, ...AccomplishmentRow.set(row) }),
        edit: (before, after) => {
          const changed = changedNotes(before, after)
          return Object.keys(changed).length === 0 ? Effect.void : patch(before.id, changed)
        },
        remove: (id) => log.write({ schema: JournalSchema, ...AccomplishmentRow.remove(id) }),
        // WHY: Claude can take a minute. What the NCO did to the bullet in that time wins.
        suggest: (asked, written) =>
          Effect.flatMap(SubscriptionRef.get(saved), (rows) => {
            const now = rows.get(asked.id)
            return now === undefined || !sameBullet(asked, now)
              ? Effect.void
              : patch(asked.id, { suggestion: suggestionFor(written, asked) })
          }),
        dropSuggestion: (id) => patch(id, { suggestion: null }),
        check: ({ id, what, impact }, wording) =>
          patch(id, { checked: { ...wording, what, impact }, suggestion: null }),
        star: (id, starred) => patch(id, { starred }),
      })
    }),
  )
}
