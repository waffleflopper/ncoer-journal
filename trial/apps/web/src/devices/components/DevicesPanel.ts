import { DeviceKey } from "@ncoer/sync/DeviceKey"
import { Button } from "@ncoer/ui/Button"
import { cn } from "@ncoer/ui/cn"
import { TextArea } from "@ncoer/ui/TextField"
import { Effect, Schema } from "effect"
import { Command, Component, Query, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

class GetDeviceKey extends Query.Service<GetDeviceKey>()("devices/GetDeviceKey", {
  args: {},
  success: Schema.String,
  staleTime: "Infinity",
}) {
  static readonly layer = this.toLayer(
    Effect.map(DeviceKey, (key) => () => Effect.succeed(key.text)),
  )
}

const DevicesPanelMessage = UiSchema.TaggedEnum({
  UpdatedCode: { code: Schema.String },
  SubmittedCode: {},
  SucceededJoinDevice: {},
  FailedJoinDevice: {},
})

class JoinDevice extends Command.Service<JoinDevice>()("devices/JoinDevice", {
  args: { code: Schema.String },
  success: DevicesPanelMessage,
}) {
  static readonly layer = this.toLayer(
    Effect.map(
      DeviceKey,
      (key) =>
        ({ code }) =>
          key.replace(code).pipe(
            Effect.match({
              onSuccess: () => DevicesPanelMessage.SucceededJoinDevice(),
              onFailure: () => DevicesPanelMessage.FailedJoinDevice(),
            }),
          ),
    ),
  )
}

const DevicesPanelNoDeps = Html.component({
  name: "DevicesPanel",
  props: Schema.Struct({ canJoin: Schema.Boolean }),
  model: Schema.Struct({
    code: Schema.String,
    status: Schema.Literals(["editing", "rejected", "joined"]),
  }),
  message: DevicesPanelMessage,
  queries: { key: { query: GetDeviceKey, args: () => ({}) } },
}).make({
  init: () => ({ code: "", status: "editing" as const }),
  update: {
    UpdatedCode: (_, { code }) => ({ code, status: "editing" as const }),
    SubmittedCode: ($) => $.run(JoinDevice.make({ code: $.model.code })),
    SucceededJoinDevice: ($) => $.evolve({ status: "joined" as const }),
    FailedJoinDevice: ($) => $.evolve({ status: "rejected" as const }),
  },
  view: (h, model) =>
    h.div.class(cn("grid gap-5")).children(
      h.p("Enter this device’s code on your other device. Anyone with it can read your journal."),
      h.queries.key._tag === "Success" &&
        h.output
          .class(
            cn("max-h-32 overflow-y-auto rounded-lg border border-line bg-raised p-3 break-all"),
          )
          .attr("aria-label", "This device’s code")
          .children(h.queries.key.value),
      h.props.canJoin
        ? h.form
            .class(cn("grid gap-5"))
            .attr("novalidate", "")
            .on("submit", DevicesPanelMessage.SubmittedCode())
            .children(
              TextArea(h, {
                name: "code",
                label: "Code from your other device",
                value: model.code,
                error: model.status === "rejected" ? "That code isn’t complete." : undefined,
                onUpdate: (code) => DevicesPanelMessage.UpdatedCode({ code }),
              }),
              Button(h, {
                variant: "plain",
                class: cn("w-full"),
                props: { type: "submit" },
              }).children("Use this code"),
            )
        : h.p("This device already has entries, so it can’t take another device’s code."),
      model.status === "joined" &&
        h.p.attr("role", "status").children("Done. Reopen the app to finish."),
    ),
})

export const DevicesPanel = DevicesPanelNoDeps.pipe(
  Component.provide([GetDeviceKey.layer, JoinDevice.layer]),
)
