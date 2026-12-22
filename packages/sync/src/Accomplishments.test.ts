import { assert, describe, it } from "@effect/vitest"
import {
  type Accomplishment,
  AccomplishmentId,
  Accomplishment as AccomplishmentSchema,
  logged,
} from "@ncoer/domain/Accomplishment"
import { type Checked, shareable, stageOf, type Written } from "@ncoer/domain/Bullet"
import { Day } from "@ncoer/domain/Day"
import { Context, Effect, Layer, Option, Schema, Stream } from "effect"
import { SecureRandom } from "effect/crypto"
import { EventJournal, EventLog, EventLogMessage } from "effect/eventlog"
import { KeyValueStore } from "effect/persistence"
import { TestClock } from "effect/testing"
import { Accomplishments, layerJournalLog, rebuild } from "./Accomplishments.ts"
import { layerIdentity } from "./DeviceKey.ts"

const id = AccomplishmentId.make("range")
const start = logged(id, { what: "0", impact: "0", date: Day.make("2026-12-20") })

const layerDevice = Accomplishments.layer.pipe(
  Layer.provideMerge(layerJournalLog),
  Layer.provideMerge(EventJournal.layerMemory),
  Layer.provide([
    layerIdentity.pipe(Layer.provide(KeyValueStore.layerMemory)),
    SecureRandom.layerWebCrypto,
    Layer.succeed(EventLog.CurrentStoreId, EventLogMessage.StoreId.make("journal")),
  ]),
)

const makeDevice = Effect.gen(function* () {
  const context = yield* Layer.build(Layer.fresh(layerDevice))
  const journal = Context.get(context, EventJournal.EventJournal)
  const accomplishments = Context.get(context, Accomplishments)
  const remoteId = EventJournal.makeRemoteIdUnsafe()
  let received = 0
  return {
    accomplishments,
    entries: journal.entries,
    entry: accomplishments.changes.pipe(
      Stream.runHead,
      Effect.map(Option.flatMap((rows) => Option.fromNullishOr(rows[0]))),
      Effect.flatMap(Effect.fromOption),
    ),
    receive: (entries: ReadonlyArray<EventJournal.Entry>) =>
      journal
        .writeFromRemote({
          remoteId,
          entries: entries.map(
            (entry) => new EventJournal.RemoteEntry({ remoteSequence: received++, entry }),
          ),
          effect: () => Effect.void,
        })
        .pipe(Effect.andThen(rebuild), Effect.provide(context)),
  }
})

const Which = Schema.Literals([0, 1])
const Value = Schema.Literals(["0", "1", "2"])
const Step = Schema.Union([
  Schema.TaggedStruct("Edit", { on: Which, field: Schema.Literals(["what", "impact"]), to: Value }),
  Schema.TaggedStruct("Open", { on: Which }),
  Schema.TaggedStruct("Check", { on: Which, text: Value }),
  Schema.TaggedStruct("Suggest", { on: Which, text: Value }),
  Schema.TaggedStruct("Receive", { on: Which, skip: Schema.Literals([0, 1, 2]) }),
  Schema.TaggedStruct("SetClock", { to: Schema.Literals([1_000, 2_000, 3_000]) }),
])

const written = (text: string): Written => ({
  text,
  block: "leads",
  alsoFits: null,
  why: "",
  missing: "",
})

const key = ({ text, block, what, impact }: Checked) => [text, block, what, impact].join("|")

describe("two devices that disagree", () => {
  it.effect.prop(
    "share only wording the NCO checked against the notes beside it, then agree",
    { steps: Schema.Array(Step).pipe(Schema.check(Schema.isMaxLength(24))) },
    ({ steps }) =>
      Effect.gen(function* () {
        const phone = yield* makeDevice
        const laptop = yield* makeDevice
        const devices = [phone, laptop] as const
        yield* phone.accomplishments.add(start)
        yield* laptop.receive(yield* phone.entries)

        const screens: [Accomplishment, Accomplishment] = [start, start]
        const approved = new Set<string>()
        const nothingUncheckedIsShared = Effect.forEach(
          devices,
          (device) =>
            Effect.map(device.entry, (entry) =>
              Option.map(shareable(entry), (bullet) =>
                assert.isTrue(approved.has(key({ ...bullet, ...entry }))),
              ),
            ),
          { concurrency: 1 },
        )

        for (const step of steps) {
          if (step._tag === "SetClock") {
            yield* TestClock.setTime(step.to)
            continue
          }
          const { accomplishments, entry, receive } = devices[step.on]
          const now = yield* entry
          switch (step._tag) {
            case "Edit":
              yield* accomplishments.edit(now, { ...now, [step.field]: step.to })
              break
            case "Open":
              screens[step.on] = now
              break
            case "Check": {
              const seen = screens[step.on]
              const wording = { text: step.text, block: "leads" } as const
              yield* accomplishments.check(seen, wording)
              approved.add(key({ ...wording, what: seen.what, impact: seen.impact }))
              break
            }
            case "Suggest":
              yield* accomplishments.suggest(screens[step.on], written(step.text))
              break
            case "Receive": {
              const entries = yield* devices[step.on === 0 ? 1 : 0].entries
              yield* receive(entries.filter((_, index) => index % 3 !== step.skip))
              break
            }
          }
          yield* nothingUncheckedIsShared
        }

        yield* phone.receive(yield* laptop.entries)
        yield* laptop.receive(yield* phone.entries)
        yield* nothingUncheckedIsShared
        assert.deepStrictEqual(yield* phone.entry, yield* laptop.entry)
      }),
    { arbitrary: { runs: 300 } },
  )
})

describe("a suggestion that arrives late", () => {
  const wording = { text: "o ran the range", block: "leads" } as const
  const suggestAfter = (
    meanwhile: (
      device: Accomplishments["Service"],
    ) => Effect.Effect<void, EventJournal.EventJournalError>,
  ) =>
    Effect.gen(function* () {
      const { accomplishments, entry } = yield* makeDevice
      yield* accomplishments.add(start)
      yield* meanwhile(accomplishments)
      yield* accomplishments.suggest(start, written("o led the range"))
      return yield* Effect.option(entry)
    })

  it.effect("shows up when nothing else happened", () =>
    Effect.gen(function* () {
      const entry = yield* suggestAfter(() => Effect.void)
      assert.deepStrictEqual(Option.map(entry, stageOf), Option.some("suggested" as const))
    }),
  )

  it.effect("never covers a bullet the NCO checked in the meantime", () =>
    Effect.gen(function* () {
      const entry = yield* suggestAfter((device) => device.check(start, wording))
      assert.deepStrictEqual(Option.flatMap(entry, shareable), Option.some(wording))
    }),
  )

  it.effect("is left out when the NCO edited or deleted the entry", () =>
    Effect.gen(function* () {
      const edited = yield* suggestAfter((device) => device.edit(start, { ...start, what: "1" }))
      assert.deepStrictEqual(Option.map(edited, stageOf), Option.some("unwritten" as const))
      const deleted = yield* suggestAfter((device) => device.remove(id))
      assert.isTrue(Option.isNone(deleted))
    }),
  )
})

describe("entries saved before bullets existed", () => {
  it("still open", () => {
    const saved = { id: "a", what: "Ran the range", impact: "", date: "2026-12-20" }
    const opened = Schema.decodeUnknownSync(AccomplishmentSchema)(saved)
    assert.deepStrictEqual(
      opened,
      logged(AccomplishmentId.make("a"), {
        what: "Ran the range",
        impact: "",
        date: Day.make("2026-12-20"),
      }),
    )
  })
})
