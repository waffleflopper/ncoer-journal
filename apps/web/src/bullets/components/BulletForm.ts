import { Accomplishment } from "@ncoer/domain/Accomplishment"
import { BlockId } from "@ncoer/domain/Block"
import {
  bulletTips,
  Form,
  freshSuggestion,
  sameBullet,
  stageOf,
  startBullet,
  Wording,
  wordingOf,
  Written,
} from "@ncoer/domain/Bullet"
import { fitsClaude, longestChange, longestNote, type Rework } from "@ncoer/domain/Writing"
import { Button } from "@ncoer/ui/Button"
import { cn } from "@ncoer/ui/cn"
import { Icon } from "@ncoer/ui/Icon"
import { TextArea } from "@ncoer/ui/TextField"
import { Option, Schema } from "effect"
import { Command, Component, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { Sparkles } from "lucide"
import { AskClaude, WritingProblem } from "#bullets/commands/AskClaude"
import { BlockPicker } from "#bullets/components/BlockPicker"
import { ClaudeNote } from "#bullets/components/ClaudeNote"

const Draft = Schema.Struct({ text: Schema.String, block: Schema.NullOr(BlockId) })
type Draft = typeof Draft.Type

export const BulletFormMessage = UiSchema.TaggedEnum({
  ClickedStart: {},
  ClickedWriteForMe: {},
  ClickedStop: {},
  SucceededWriting: { written: Schema.Array(Written) },
  FailedWriting: { problem: WritingProblem },
  ChangedEntry: {},
  UpdatedText: { value: Schema.String },
  PickedBlock: { block: BlockId },
  UpdatedChange: { value: Schema.String },
  ClickedChange: { change: Schema.String },
  SubmittedChange: {},
  ClickedGoBack: {},
  SubmittedForm: {},
  ClickedDrop: {},
  ClickedEditNotes: {},
  ClickedDiscard: {},
  ClickedKeepWriting: {},
})

export const BulletFormEvents = UiSchema.TaggedEnum({
  Changed: { unsaved: Schema.Boolean },
  Suggested: { written: Written },
  Checked: { wording: Wording },
  RequestedDrop: {},
  RequestedEditNotes: {},
  RequestedDiscard: {},
  RequestedStay: {},
})

const saved = (entry: Accomplishment): Draft =>
  Option.getOrElse(wordingOf(entry), () => ({ text: "", block: null }))

const quickChanges = ["Make it shorter", "Lead with the result", "Try different wording"]

export const BulletFormNoDeps = Html.component({
  name: "BulletForm",
  props: Schema.Struct({
    entry: Accomplishment,
    form: Form,
    asking: Schema.Boolean,
    inBatch: Schema.Boolean,
  }),
  model: Schema.Struct({
    draft: Draft,
    started: Schema.Boolean,
    tried: Schema.Boolean,
    change: Schema.String,
    before: Schema.NullOr(Draft),
    problem: Schema.NullOr(WritingProblem),
  }),
  message: BulletFormMessage,
  events: BulletFormEvents,
}).make({
  init: ($) => {
    const draft = saved($.props.entry)
    return {
      draft,
      started: draft.text !== "",
      tried: false,
      change: "",
      before: null,
      problem: null,
    }
  },
  onPropsChange: ({ entry }, previous) =>
    sameBullet(entry, previous.entry) ? undefined : BulletFormMessage.ChangedEntry(),
  update: ($, message) => {
    const { entry, form } = $.props
    const write = (draft: Draft) => {
      const last = saved(entry)
      return $.evolve({ draft, started: true }).emit(
        BulletFormEvents.Changed({
          unsaved: draft.text !== last.text || draft.block !== last.block,
        }),
      )
    }
    const ask = (rework: Rework | null) =>
      $.evolve({ problem: null, change: rework?.change ?? "" }).run(
        AskClaude.make({ form, asks: [{ entry, rework }] }).pipe(
          Command.match({
            onSuccess: (written) => BulletFormMessage.SucceededWriting({ written }),
            onFailure: (problem) => BulletFormMessage.FailedWriting({ problem }),
          }),
        ),
      )
    return BulletFormMessage.match(message, {
      ClickedStart: () => write({ ...$.model.draft, text: startBullet(entry, form) }),
      ClickedWriteForMe: () => ask(null),
      ClickedStop: () => $.run(Command.interrupt(AskClaude)),
      SucceededWriting: ({ written: [written] }) =>
        written === undefined
          ? $.model
          : $.evolve({ change: "" }).emit(BulletFormEvents.Suggested({ written })),
      FailedWriting: ({ problem }) => $.evolve({ problem }),
      ChangedEntry: () => {
        const { draft } = $.model
        return $.evolve({
          draft: saved(entry),
          started: true,
          tried: false,
          before: draft.text.trim() === "" ? null : draft,
        })
      },
      UpdatedText: ({ value }) => write({ ...$.model.draft, text: value }),
      PickedBlock: ({ block }) => write({ ...$.model.draft, block }),
      UpdatedChange: ({ value }) => $.evolve({ change: value }),
      ClickedChange: ({ change }) => ask({ wording: $.model.draft, change }),
      SubmittedChange: () => {
        const change = $.model.change.trim()
        return change === "" ? $.model : ask({ wording: $.model.draft, change })
      },
      ClickedGoBack: () => {
        const { before } = $.model
        return before === null ? $.model : write(before)
      },
      SubmittedForm: () => {
        const { block } = $.model.draft
        const text = $.model.draft.text.trim()
        return text === "" || block === null
          ? $.evolve({ tried: true })
          : $.emit(BulletFormEvents.Checked({ wording: { text, block } }))
      },
      ClickedDrop: () => $.emit(BulletFormEvents.RequestedDrop()),
      ClickedEditNotes: () => $.emit(BulletFormEvents.RequestedEditNotes()),
      ClickedDiscard: () => $.emit(BulletFormEvents.RequestedDiscard()),
      ClickedKeepWriting: () => $.emit(BulletFormEvents.RequestedStay()),
    })
  },
  view: (h, { draft, started, tried, change, before, problem }) => {
    const { entry, form, asking, inBatch } = h.props
    if (asking)
      return h.div.class(cn("grid gap-4")).children(
        h.p.attr("role", "alert").children("This bullet isn’t saved yet."),
        draft.text.trim() !== "" &&
          h.p.class(cn("rounded-lg bg-raised px-4 py-3 wrap-anywhere")).children(draft.text),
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

    const notes = h.section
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
      )

    if (h.isRunning(AskClaude))
      return h.div.class(cn("grid gap-5")).children(
        notes,
        h.p.attr("role", "status").children("Claude is writing. This can take a minute."),
        Button(h, {
          variant: "plain",
          class: cn("w-full"),
          onPress: BulletFormMessage.ClickedStop(),
        }).children("Stop"),
      )

    const fits = fitsClaude(entry)
    const cannotAsk = inBatch
      ? "Claude is already writing this one with the others."
      : !fits && `Claude can take up to ${longestNote} characters, and this entry is longer.`
    const claudeNote = ClaudeNote(h, { problem, sends: "what you wrote" })

    if (!started)
      return h.div.class(cn("grid gap-4")).children(
        notes,
        cannotAsk === false
          ? h.div.class(cn("grid gap-3")).children(
              Button(h, {
                variant: "main",
                class: cn("w-full"),
                onPress: BulletFormMessage.ClickedWriteForMe(),
              }).children(Icon(h, Sparkles), "Write it for me"),
              claudeNote,
            )
          : h.p.class(cn("text-soft")).children(cannotAsk),
        Button(h, {
          variant: "plain",
          class: cn("w-full"),
          onPress: BulletFormMessage.ClickedStart(),
        }).children("I’ll write it myself"),
      )

    const stage = stageOf(entry)
    const suggestion = Option.getOrNull(freshSuggestion(entry))
    const tips = [
      ...(stage === "changed"
        ? ["You edited the entry after this was checked. Make sure it still matches."]
        : []),
      ...bulletTips(draft.text, entry, form),
    ]
    return h.div.class(cn("grid gap-5")).children(
      notes,
      h.form
        .class(cn("grid gap-5"))
        .attr("novalidate", "")
        .on("submit", BulletFormMessage.SubmittedForm())
        .children(
          suggestion !== null &&
            h.p.children("Claude wrote this. Make sure it’s true before you use it."),
          TextArea(h, {
            name: "bullet",
            label: form === "9-3" ? "NCOER wording" : "NCOER bullet",
            value: draft.text,
            error: tried && draft.text.trim() === "" ? "Write the bullet first" : undefined,
            onUpdate: (value) => BulletFormMessage.UpdatedText({ value }),
          }),
          before !== null &&
            before.text !== draft.text &&
            Button(h, {
              variant: "link",
              class: cn("justify-self-start"),
              onPress: BulletFormMessage.ClickedGoBack(),
            }).children("Go back to the wording before"),
          tips.length > 0 &&
            h.ul
              .class(cn("grid gap-2"))
              .children(
                tips.map((tip) =>
                  h.li.key(tip).class(cn("rounded-lg bg-amber-wash px-3.5 py-2.5")).children(tip),
                ),
              ),
          suggestion !== null &&
            suggestion.missing !== "" &&
            h.div.class(cn("grid gap-1 rounded-lg bg-raised px-4 pt-3 pb-0.5")).children(
              h.p.children(`To make it stronger: ${suggestion.missing}`),
              Button(h, {
                variant: "link",
                class: cn("justify-self-start"),
                onPress: BulletFormMessage.ClickedEditNotes(),
              }).children("Add it to my entry"),
            ),
          BlockPicker(h, {
            value: draft.block,
            missing: tried && draft.block === null,
            suggested: suggestion,
            onPick: (block) => BulletFormMessage.PickedBlock({ block }),
          }),
          Button(h, {
            variant: "main",
            class: cn("w-full"),
            props: { type: "submit" },
          }).children(stage === "ready" ? "Save" : "Use this bullet"),
        ),
      cannotAsk === false &&
        draft.text.trim() !== "" &&
        draft.text.length <= longestNote &&
        h.form
          .class(cn("grid gap-3 border-t border-line pt-5"))
          .attr("novalidate", "")
          .on("submit", BulletFormMessage.SubmittedChange())
          .children(
            h.h3
              .class(cn("font-head text-base font-semibold"))
              .children("Want it written differently?"),
            h.div.class(cn("flex flex-wrap gap-2")).children(
              [...(stage === "changed" ? ["Match what I wrote now"] : []), ...quickChanges].map(
                (quick) =>
                  Button(h, {
                    variant: "chip",
                    onPress: BulletFormMessage.ClickedChange({ change: quick }),
                  })
                    .key(quick)
                    .children(quick),
              ),
            ),
            TextArea(h, {
              name: "change",
              label: "Or say what to change",
              value: change,
              maxLength: longestChange,
              onUpdate: (value) => BulletFormMessage.UpdatedChange({ value }),
            }),
            Button(h, {
              variant: "plain",
              class: cn("w-full"),
              props: { type: "submit" },
            }).children("Rewrite"),
            claudeNote,
          ),
      suggestion !== null &&
        Button(h, {
          variant: "danger",
          class: cn("justify-self-start"),
          onPress: BulletFormMessage.ClickedDrop(),
        }).children("Don’t use this suggestion"),
    )
  },
})

export const BulletForm = BulletFormNoDeps.pipe(Component.provide([AskClaude.layer]))
