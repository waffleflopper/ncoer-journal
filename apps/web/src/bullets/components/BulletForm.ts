import { Accomplishment } from "@ncoer/domain/Accomplishment"
import { BlockId } from "@ncoer/domain/Block"
import { bulletTips, Form, stageOf, startBullet, Wording, wordingOf } from "@ncoer/domain/Bullet"
import { Button } from "@ncoer/ui/Button"
import { cn } from "@ncoer/ui/cn"
import { TextArea } from "@ncoer/ui/TextField"
import { Option, Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { BlockPicker } from "#bullets/components/BlockPicker"

const Written = Schema.Struct({ text: Schema.String, block: Schema.NullOr(BlockId) })

const BulletFormMessage = UiSchema.TaggedEnum({
  ClickedStart: {},
  UpdatedText: { value: Schema.String },
  PickedBlock: { block: BlockId },
  SubmittedForm: {},
  ClickedEditNotes: {},
  ClickedDiscard: {},
  ClickedKeepWriting: {},
})

const BulletFormEvents = UiSchema.TaggedEnum({
  Changed: { unsaved: Schema.Boolean },
  Checked: { wording: Wording },
  RequestedEditNotes: {},
  RequestedDiscard: {},
  RequestedStay: {},
})

const saved = (entry: Accomplishment): typeof Written.Type =>
  Option.getOrElse(wordingOf(entry), () => ({ text: "", block: null }))

export const BulletForm = Html.component({
  name: "BulletForm",
  props: Schema.Struct({ entry: Accomplishment, form: Form, asking: Schema.Boolean }),
  model: Schema.Struct({ written: Written, started: Schema.Boolean, tried: Schema.Boolean }),
  message: BulletFormMessage,
  events: BulletFormEvents,
}).make({
  init: ($) => {
    const written = saved($.props.entry)
    return { written, started: written.text !== "", tried: false }
  },
  update: ($, message) => {
    const { entry, form } = $.props
    const write = (written: typeof Written.Type) => {
      const before = saved(entry)
      return $.evolve({ written, started: true }).emit(
        BulletFormEvents.Changed({
          unsaved: written.text !== before.text || written.block !== before.block,
        }),
      )
    }
    return BulletFormMessage.match(message, {
      ClickedStart: () => write({ ...$.model.written, text: startBullet(entry, form) }),
      UpdatedText: ({ value }) => write({ ...$.model.written, text: value }),
      PickedBlock: ({ block }) => write({ ...$.model.written, block }),
      SubmittedForm: () => {
        const { block } = $.model.written
        const text = $.model.written.text.trim()
        return text === "" || block === null
          ? $.evolve({ tried: true })
          : $.emit(BulletFormEvents.Checked({ wording: { text, block } }))
      },
      ClickedEditNotes: () => $.emit(BulletFormEvents.RequestedEditNotes()),
      ClickedDiscard: () => $.emit(BulletFormEvents.RequestedDiscard()),
      ClickedKeepWriting: () => $.emit(BulletFormEvents.RequestedStay()),
    })
  },
  view: (h, { written, started, tried }) => {
    const { entry, form, asking } = h.props
    if (asking)
      return h.div.class(cn("grid gap-4")).children(
        h.p.attr("role", "alert").children("This bullet isn’t saved yet."),
        written.text.trim() !== "" &&
          h.p.class(cn("rounded-lg bg-raised px-4 py-3 wrap-anywhere")).children(written.text),
        Button(h, {
          variant: "main",
          class: cn("w-full"),
          onPress: BulletFormMessage.ClickedKeepWriting(),
        }).children("Keep writing"),
        Button(h, {
          variant: "danger",
          class: cn("justify-self-start"),
          onPress: BulletFormMessage.ClickedDiscard(),
        }).children("Leave without saving"),
      )
    const stage = stageOf(entry)
    const tips = [
      ...(stage === "changed"
        ? ["You edited the entry after this was checked. Make sure it still matches."]
        : []),
      ...bulletTips(written.text, entry, form),
    ]
    return h.div.class(cn("grid gap-5")).children(
      h.section
        .class(cn("grid gap-1 rounded-lg bg-raised px-4 pt-3 pb-0.5"))
        .attr("aria-label", "What you wrote")
        .children(
          h.p.class(cn("wrap-anywhere")).children(entry.what),
          entry.impact !== "" && h.p.class(cn("wrap-anywhere text-soft")).children(entry.impact),
          Button(h, {
            variant: "link",
            class: cn("justify-self-start"),
            onPress: BulletFormMessage.ClickedEditNotes(),
          }).children(entry.impact === "" ? "Add the impact first" : "Edit what I wrote"),
        ),
      started
        ? h.form
            .class(cn("grid gap-5"))
            .attr("novalidate", "")
            .on("submit", BulletFormMessage.SubmittedForm())
            .children(
              TextArea(h, {
                name: "bullet",
                label: form === "9-3" ? "NCOER wording" : "NCOER bullet",
                value: written.text,
                error: tried && written.text.trim() === "" ? "Write the bullet first" : undefined,
                onUpdate: (value) => BulletFormMessage.UpdatedText({ value }),
              }),
              tips.length > 0 &&
                h.ul
                  .class(cn("grid gap-2"))
                  .children(
                    tips.map((tip) =>
                      h.li
                        .key(tip)
                        .class(cn("rounded-lg bg-amber-wash px-3.5 py-2.5"))
                        .children(tip),
                    ),
                  ),
              BlockPicker(h, {
                value: written.block,
                missing: tried && written.block === null,
                onPick: (block) => BulletFormMessage.PickedBlock({ block }),
              }),
              Button(h, {
                variant: "main",
                class: cn("w-full"),
                props: { type: "submit" },
              }).children(stage === "ready" ? "Save" : "Use this bullet"),
            )
        : Button(h, {
            variant: "main",
            class: cn("w-full"),
            onPress: BulletFormMessage.ClickedStart(),
          }).children("Write the bullet"),
    )
  },
})
