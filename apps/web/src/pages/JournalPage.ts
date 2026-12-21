import {
  Accomplishment,
  AccomplishmentId,
  AccomplishmentNotes,
  logged,
} from "@ncoer/domain/Accomplishment"
import { type Form, Wording } from "@ncoer/domain/Bullet"
import { Day, today } from "@ncoer/domain/Day"
import { Accomplishments } from "@ncoer/sync/Accomplishments"
import type { ConnectionState } from "@ncoer/sync/Connection"
import { Button } from "@ncoer/ui/Button"
import { cn } from "@ncoer/ui/cn"
import { Sheet } from "@ncoer/ui/Sheet"
import { Effect, Layer, Schema } from "effect"
import { SecureRandom } from "effect/crypto"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { AccomplishmentForm } from "#accomplishments/components/AccomplishmentForm"
import { LogList } from "#accomplishments/components/LogList"
import { ListAccomplishments } from "#accomplishments/queries/ListAccomplishments"
import { BulletForm } from "#bullets/components/BulletForm"
import { BulletList } from "#bullets/components/BulletList"
import { Tab, TabBar } from "#components/TabBar"
import { DevicesPanel } from "#devices/components/DevicesPanel"
import { GetConnection } from "#devices/queries/GetConnection"

export const JournalPageMessage = UiSchema.TaggedEnum({
  ClickedTab: { tab: Tab },
  CompletedScroll: {},
  ClickedAdd: {},
  SucceededReadToday: { today: Day },
  ClickedEntry: { entry: Accomplishment },
  ClickedDevices: {},
  RequestedCloseSheet: {},
  SubmittedNotes: { notes: AccomplishmentNotes },
  RequestedDelete: {},
  ClickedBullet: { entry: Accomplishment },
  ChangedBullet: { unsaved: Schema.Boolean },
  CheckedBullet: { wording: Wording },
  ClickedEditNotes: {},
  ClickedDiscardBullet: {},
  ClickedKeepWriting: {},
  StarredBullet: { id: AccomplishmentId, starred: Schema.Boolean },
  SucceededSave: {},
  FailedSave: {},
})

const OpenSheet = Schema.TaggedUnion({
  None: {},
  Add: { today: Day },
  Edit: { entry: Accomplishment },
  Bullet: {
    entry: Accomplishment,
    unsaved: Schema.Boolean,
    leaving: Schema.Literals(["no", "toClose", "toNotes"]),
  },
  Devices: {},
})

export class ReadToday extends Command.Service<ReadToday>()("log/ReadToday", {
  success: JournalPageMessage,
}) {
  static readonly layer = this.toLayer(
    Effect.succeed(() =>
      Effect.map(today, (day) => JournalPageMessage.SucceededReadToday({ today: day })),
    ),
  )
}

const Change = Schema.TaggedUnion({
  Add: { notes: AccomplishmentNotes },
  Edit: { before: Accomplishment, notes: AccomplishmentNotes },
  Remove: { id: AccomplishmentId },
  Check: { asShown: Accomplishment, wording: Wording },
  Star: { id: AccomplishmentId, starred: Schema.Boolean },
})

export class SaveChange extends Command.Service<SaveChange>()("log/SaveChange", {
  args: { change: Change },
  success: JournalPageMessage,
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
          Check: ({ asShown, wording }) => accomplishments.check(asShown, wording),
          Star: ({ id, starred }) => accomplishments.star(id, starred),
        }).pipe(
          Effect.match({
            onSuccess: () => JournalPageMessage.SucceededSave(),
            onFailure: () => JournalPageMessage.FailedSave(),
          }),
        )
    }),
  ).pipe(Layer.provide(SecureRandom.layerWebCrypto))
}

// LIMIT: Until setup is rebuilt, every bullet uses the SSG to MSG form.
const form: Form = "9-2"

const Top = Html.ref("Top", "div")

const connectionText: Record<ConnectionState, string> = {
  off: "Saved on this device",
  offline: "Offline. Saved on this device",
  online: "Connected",
  unsupported: "Update your browser to sync",
}

export const JournalPageNoDeps = Html.component({
  name: "JournalPage",
  model: Schema.Struct({ tab: Tab, sheet: OpenSheet, saveFailed: Schema.Boolean }),
  message: JournalPageMessage,
  queries: {
    entries: { query: ListAccomplishments, args: () => ({}) },
    connection: { query: GetConnection, args: () => ({}) },
  },
}).make({
  init: () => ({
    tab: "log" as const,
    sheet: OpenSheet.make({ _tag: "None" }),
    saveFailed: false,
  }),
  update: {
    ClickedTab: ($, { tab }) =>
      $.evolve({ tab }).run(
        HtmlCommand.scrollIntoView(Top, () => JournalPageMessage.CompletedScroll(), {
          behavior: "instant",
          block: "start",
        }),
      ),
    CompletedScroll: ($) => $.model,
    ClickedAdd: ($) => $.run(ReadToday.make()),
    SucceededReadToday: ($, { today }) =>
      $.model.sheet._tag === "None" ? $.evolve({ sheet: { _tag: "Add", today } }) : $.model,
    ClickedEntry: ($, { entry }) => $.evolve({ sheet: { _tag: "Edit", entry } }),
    ClickedDevices: ($) => $.evolve({ sheet: { _tag: "Devices" } }),
    RequestedCloseSheet: ($) => {
      const { sheet } = $.model
      return sheet._tag === "Bullet" && sheet.unsaved
        ? $.evolve({ sheet: { ...sheet, leaving: sheet.leaving === "no" ? "toClose" : "no" } })
        : $.evolve({ sheet: { _tag: "None" } })
    },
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
    ClickedBullet: ($, { entry }) =>
      $.evolve({ sheet: { _tag: "Bullet", entry, unsaved: false, leaving: "no" } }),
    ChangedBullet: ($, { unsaved }) => {
      const { sheet } = $.model
      if (sheet._tag !== "Bullet") return $.model
      return $.evolve({ sheet: { ...sheet, unsaved, leaving: "no" } })
    },
    CheckedBullet: ($, { wording }) => {
      const { sheet } = $.model
      if (sheet._tag !== "Bullet") return $.model
      return $.evolve({ sheet: { _tag: "None" } }).run(
        SaveChange.make({ change: { _tag: "Check", asShown: sheet.entry, wording } }),
      )
    },
    ClickedEditNotes: ($) => {
      const { sheet } = $.model
      if (sheet._tag !== "Bullet") return $.model
      return $.evolve({
        sheet: sheet.unsaved
          ? { ...sheet, leaving: "toNotes" }
          : { _tag: "Edit", entry: sheet.entry },
      })
    },
    ClickedDiscardBullet: ($) => {
      const { sheet } = $.model
      if (sheet._tag !== "Bullet" || sheet.leaving === "no") return $.model
      return $.evolve({
        sheet:
          sheet.leaving === "toNotes" ? { _tag: "Edit", entry: sheet.entry } : { _tag: "None" },
      })
    },
    ClickedKeepWriting: ($) => {
      const { sheet } = $.model
      return sheet._tag === "Bullet" ? $.evolve({ sheet: { ...sheet, leaving: "no" } }) : $.model
    },
    StarredBullet: ($, { id, starred }) =>
      $.run(SaveChange.make({ change: { _tag: "Star", id, starred } })),
    SucceededSave: ($) => $.model,
    FailedSave: ($) => $.evolve({ saveFailed: true }),
  },
  view: (h, { tab, sheet, saveFailed }) => {
    const date = sheet._tag === "Add" ? sheet.today : Day.make("2000-01-01")
    const { entries } = h.queries
    const canJoin = entries._tag === "Success" && entries.value.length === 0
    const connection = AsyncResult.getOrElse(h.queries.connection, () => "off" as const)
    const logHeader = h.header.class(cn("bg-top pt-safe pb-4 text-on-top")).children(
      h.div.class(cn("mx-auto max-w-xl px-5")).children(
        h.div
          .class(cn("flex items-center justify-between gap-4 text-label text-on-top-soft"))
          .children(
            h.p.attr("role", "status").children(connectionText[connection]),
            Button(h, {
              variant: "onDark",
              onPress: JournalPageMessage.ClickedDevices(),
            }).children("Devices"),
          ),
        h.h1.class(cn("font-head text-title font-bold")).children("Your log"),
      ),
    )
    return h.div.ref(Top).children(
      tab === "log" && logHeader,
      saveFailed &&
        h.p
          .class(cn("mx-auto max-w-xl px-5 pt-5 text-danger"))
          .attr("role", "alert")
          .children("A change wasn’t saved on this device. Check your entries and log it again."),
      tab === "log"
        ? h.main.class(cn("mx-auto max-w-xl px-5 pb-past-bar")).children(
            LogList(h, {
              onEmit: { Opened: ({ entry }) => JournalPageMessage.ClickedEntry({ entry }) },
            }),
          )
        : BulletList(h, {
            onEmit: {
              Opened: ({ entry }) => JournalPageMessage.ClickedBullet({ entry }),
              Starred: ({ id, starred }) => JournalPageMessage.StarredBullet({ id, starred }),
            },
          }),
      TabBar(h, {
        tab,
        onTab: (next) => JournalPageMessage.ClickedTab({ tab: next }),
        onAdd: JournalPageMessage.ClickedAdd(),
      }),
      Sheet(h, {
        name: "notes",
        title: sheet._tag === "Edit" ? "Edit entry" : "Add to your journal",
        open: sheet._tag === "Add" || sheet._tag === "Edit",
        onClose: JournalPageMessage.RequestedCloseSheet(),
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
              Submitted: ({ notes }) => JournalPageMessage.SubmittedNotes({ notes }),
              RequestedDelete: () => JournalPageMessage.RequestedDelete(),
            },
          }),
      }),
      Sheet(h, {
        name: "bullet",
        title: "Your bullet",
        open: sheet._tag === "Bullet",
        onClose: JournalPageMessage.RequestedCloseSheet(),
        body: () =>
          sheet._tag === "Bullet" &&
          BulletForm(h, {
            key: sheet.entry.id,
            props: { entry: sheet.entry, form, asking: sheet.leaving !== "no" },
            onEmit: {
              Changed: ({ unsaved }) => JournalPageMessage.ChangedBullet({ unsaved }),
              Checked: ({ wording }) => JournalPageMessage.CheckedBullet({ wording }),
              RequestedEditNotes: () => JournalPageMessage.ClickedEditNotes(),
              RequestedStay: () => JournalPageMessage.ClickedKeepWriting(),
              RequestedDiscard: () => JournalPageMessage.ClickedDiscardBullet(),
            },
          }),
      }),
      Sheet(h, {
        name: "devices",
        title: "Your devices",
        open: sheet._tag === "Devices",
        onClose: JournalPageMessage.RequestedCloseSheet(),
        body: () => DevicesPanel(h, { props: { canJoin } }),
      }),
    )
  },
})

export const JournalPage = JournalPageNoDeps.pipe(
  Component.provide([
    ListAccomplishments.layer,
    GetConnection.layer,
    ReadToday.layer,
    SaveChange.layer,
  ]),
)
