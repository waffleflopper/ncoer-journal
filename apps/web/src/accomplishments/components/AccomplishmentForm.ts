import { AccomplishmentNotes } from "@ncoer/domain/Accomplishment"
import { Day, isDay } from "@ncoer/domain/Day"
import { Button } from "@ncoer/ui/Button"
import { cn } from "@ncoer/ui/cn"
import { DateField, TextArea } from "@ncoer/ui/TextField"
import { Option, Schema } from "effect"
import { UiSchema, Validation } from "effect/ui"
import { Html } from "effect/ui/html"

const Notes = Validation.make({
  what: {
    required: "Say what you did",
    rules: [[(what) => what.trim() !== "", "Say what you did"]],
  },
  impact: {},
  date: { required: "Pick a date", rules: [[isDay, "Pick a date"]] },
})

const FieldName = Schema.Literals(["what", "impact", "date"])

export const AccomplishmentFormMessage = UiSchema.TaggedEnum({
  UpdatedField: { name: FieldName, value: Schema.String },
  SubmittedForm: {},
  ClickedDelete: {},
})

export const AccomplishmentFormEvents = UiSchema.TaggedEnum({
  Submitted: { notes: AccomplishmentNotes },
  RequestedDelete: {},
})

export const AccomplishmentForm = Html.component({
  name: "AccomplishmentForm",
  props: Schema.Struct({ initial: AccomplishmentNotes, saved: Schema.Boolean }),
  model: Schema.Struct({ form: Notes.State }),
  message: AccomplishmentFormMessage,
  events: AccomplishmentFormEvents,
}).make({
  init: ($) => ({ form: Notes.init($.props.initial) }),
  update: {
    UpdatedField: ($, { name, value }) => $.evolve({ form: Notes.change(name, value) }),
    SubmittedForm: ($) => {
      const form = Notes.submit($.model.form)
      return Option.match(Notes.validate(form).value, {
        onNone: () => ({ form }),
        onSome: ({ what, impact, date }) =>
          $.set({ form }).emit(
            AccomplishmentFormEvents.Submitted({
              notes: { what: what.trim(), impact: impact.trim(), date: Day.make(date) },
            }),
          ),
      })
    },
    ClickedDelete: ($) => $.emit(AccomplishmentFormEvents.RequestedDelete()),
  },
  view: (h, { form }) => {
    const { saved } = h.props
    const { fields } = Notes.validate(form)
    const field = (name: typeof FieldName.Type, label: string) => {
      const state = fields[name]
      return {
        name,
        label,
        value: state.value,
        error: state._tag === "Invalid" ? state.errors[0] : undefined,
        onUpdate: (value: string) => AccomplishmentFormMessage.UpdatedField({ name, value }),
      }
    }
    return h.form
      .class(cn("grid gap-5"))
      .attr("novalidate", "")
      .on("submit", AccomplishmentFormMessage.SubmittedForm())
      .children(
        TextArea(h, field("what", "What did you do?")),
        TextArea(h, {
          ...field("impact", "What came of it?"),
          placeholder: "Numbers help. You can add this later.",
        }),
        DateField(h, field("date", "When?")),
        Button(h, { variant: "main", class: cn("w-full"), props: { type: "submit" } }).children(
          saved ? "Save" : "Log it",
        ),
        saved &&
          Button(h, {
            variant: "danger",
            class: cn("justify-self-start"),
            onPress: AccomplishmentFormMessage.ClickedDelete(),
          }).children("Delete"),
      )
  },
})
