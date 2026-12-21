import {
  Accomplishment,
  AccomplishmentId,
  AccomplishmentNotes,
  logged,
} from "@ncoer/domain/Accomplishment"
import { Day, today } from "@ncoer/domain/Day"
import { Accomplishments } from "@ncoer/sync/Accomplishments"
import type { ConnectionState } from "@ncoer/sync/Connection"
import { Button } from "@ncoer/ui/Button"
import { cn } from "@ncoer/ui/cn"
import { Icon } from "@ncoer/ui/Icon"
import { Sheet } from "@ncoer/ui/Sheet"
import { Effect, Layer, Schema } from "effect"
import { SecureRandom } from "effect/crypto"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { Plus } from "lucide"
import { AccomplishmentForm } from "#accomplishments/components/AccomplishmentForm"
import { LogList } from "#accomplishments/components/LogList"
import { ListAccomplishments } from "#accomplishments/queries/ListAccomplishments"
import { DevicesPanel } from "#devices/components/DevicesPanel"
import { GetConnection } from "#devices/queries/GetConnection"

export const LogPageMessage = UiSchema.TaggedEnum({
  ClickedAdd: {},
  SucceededReadToday: { today: Day },
  ClickedEntry: { entry: Accomplishment },
  ClickedDevices: {},
  RequestedCloseSheet: {},
  SubmittedNotes: { notes: AccomplishmentNotes },
  RequestedDelete: {},
  SucceededSave: {},
  FailedSave: {},
})

const OpenSheet = Schema.TaggedUnion({
  None: {},
  Add: { today: Day },
  Edit: { entry: Accomplishment },
  Devices: {},
})

export class ReadToday extends Command.Service<ReadToday>()("log/ReadToday", {
  success: LogPageMessage,
}) {
  static readonly layer = this.toLayer(
    Effect.succeed(() =>
      Effect.map(today, (day) => LogPageMessage.SucceededReadToday({ today: day })),
    ),
  )
}

const Change = Schema.TaggedUnion({
  Add: { notes: AccomplishmentNotes },
  Edit: { before: Accomplishment, notes: AccomplishmentNotes },
  Remove: { id: AccomplishmentId },
})

export class SaveChange extends Command.Service<SaveChange>()("log/SaveChange", {
  args: { change: Change },
  success: LogPageMessage,
  mode: "queue",
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const accomplishments = yield* Accomplishments
      const random = yield* SecureRandom.SecureRandom
      return ({ change }) =>
        Change.match(change, {
          Add: ({ notes }) =>
            Effect.flatMap(random.uuidV7(), (id) =>
              accomplishments.add(logged(AccomplishmentId.make(id), notes)),
            ),
          Edit: ({ before, notes }) => accomplishments.edit(before, notes),
          Remove: ({ id }) => accomplishments.remove(id),
        }).pipe(
          Effect.match({
            onSuccess: () => LogPageMessage.SucceededSave(),
            onFailure: () => LogPageMessage.FailedSave(),
          }),
        )
    }),
  ).pipe(Layer.provide(SecureRandom.layerWebCrypto))
}

const connectionText: Record<ConnectionState, string> = {
  off: "Saved on this device",
  offline: "Offline. Saved on this device",
  online: "Connected",
  unsupported: "Update your browser to sync",
}

export const LogPageNoDeps = Html.component({
  name: "LogPage",
  model: Schema.Struct({ sheet: OpenSheet, saveFailed: Schema.Boolean }),
  message: LogPageMessage,
  queries: {
    entries: { query: ListAccomplishments, args: () => ({}) },
    connection: { query: GetConnection, args: () => ({}) },
  },
}).make({
  init: () => ({ sheet: OpenSheet.make({ _tag: "None" }), saveFailed: false }),
  update: {
    ClickedAdd: ($) => $.run(ReadToday.make()),
    SucceededReadToday: ($, { today }) =>
      $.model.sheet._tag === "None" ? $.evolve({ sheet: { _tag: "Add", today } }) : $.model,
    ClickedEntry: ($, { entry }) => $.evolve({ sheet: { _tag: "Edit", entry } }),
    ClickedDevices: ($) => $.evolve({ sheet: { _tag: "Devices" } }),
    RequestedCloseSheet: ($) => $.evolve({ sheet: { _tag: "None" } }),
    SubmittedNotes: ($, { notes }) => {
      const { sheet } = $.model
      if (sheet._tag !== "Add" && sheet._tag !== "Edit") return $.model
      return $.evolve({ sheet: { _tag: "None" } }).run(
        SaveChange.make({
          change:
            sheet._tag === "Add"
              ? { _tag: "Add", notes }
              : { _tag: "Edit", before: sheet.entry, notes },
        }),
      )
    },
    RequestedDelete: ($) => {
      const { sheet } = $.model
      if (sheet._tag !== "Edit") return $.model
      return $.evolve({ sheet: { _tag: "None" } }).run(
        SaveChange.make({ change: { _tag: "Remove", id: sheet.entry.id } }),
      )
    },
    SucceededSave: ($) => $.model,
    FailedSave: ($) => $.evolve({ saveFailed: true }),
  },
  view: (h, { sheet, saveFailed }) => {
    const date = sheet._tag === "Add" ? sheet.today : Day.make("2000-01-01")
    const { entries } = h.queries
    const canJoin = entries._tag === "Success" && entries.value.length === 0
    const connection = AsyncResult.getOrElse(h.queries.connection, () => "off" as const)
    return h.div(
      h.header.class(cn("bg-top pt-safe pb-4 text-on-top")).children(
        h.div.class(cn("mx-auto max-w-xl px-5")).children(
          h.div
            .class(cn("flex items-center justify-between gap-4 text-label text-on-top-soft"))
            .children(
              h.p.attr("role", "status").children(connectionText[connection]),
              Button(h, {
                variant: "onDark",
                onPress: LogPageMessage.ClickedDevices(),
              }).children("Devices"),
            ),
          h.h1.class(cn("font-head text-title font-bold")).children("Your log"),
        ),
      ),
      saveFailed &&
        h.p
          .class(cn("mx-auto max-w-xl px-5 pt-5 text-danger"))
          .attr("role", "alert")
          .children("A change wasn’t saved on this device. Check your entries and log it again."),
      h.main
        .class(cn("mx-auto max-w-xl px-5 pb-32"))
        .children(
          LogList(h, { onEmit: { Opened: ({ entry }) => LogPageMessage.ClickedEntry({ entry }) } }),
        ),
      h.div
        .class(cn("fixed inset-x-0 bottom-safe flex justify-center"))
        .children(
          Button(h, { variant: "add", onPress: LogPageMessage.ClickedAdd() })
            .attr("aria-label", "Add to your journal")
            .children(Icon(h, Plus)),
        ),
      Sheet(h, {
        name: "notes",
        title: sheet._tag === "Edit" ? "Edit entry" : "Add to your journal",
        open: sheet._tag === "Add" || sheet._tag === "Edit",
        onClose: LogPageMessage.RequestedCloseSheet(),
        body: () =>
          AccomplishmentForm(h, {
            key: sheet._tag === "Edit" ? sheet.entry.id : "new",
            props: {
              saved: sheet._tag === "Edit",
              initial:
                sheet._tag === "Edit"
                  ? { what: sheet.entry.what, impact: sheet.entry.impact, date: sheet.entry.date }
                  : { what: "", impact: "", date },
            },
            onEmit: {
              Submitted: ({ notes }) => LogPageMessage.SubmittedNotes({ notes }),
              RequestedDelete: () => LogPageMessage.RequestedDelete(),
            },
          }),
      }),
      Sheet(h, {
        name: "devices",
        title: "Your devices",
        open: sheet._tag === "Devices",
        onClose: LogPageMessage.RequestedCloseSheet(),
        body: () => DevicesPanel(h, { props: { canJoin } }),
      }),
    )
  },
})

export const LogPage = LogPageNoDeps.pipe(
  Component.provide([
    ListAccomplishments.layer,
    GetConnection.layer,
    ReadToday.layer,
    SaveChange.layer,
  ]),
)
