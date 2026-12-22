import type { Html } from "effect/ui/html"
import { Field, Input } from "effect/ui/kit"
import { cn } from "./cn.ts"

const control =
  "min-h-12 w-full rounded-lg border border-edge bg-raised px-3 py-2.5 text-ink placeholder:text-soft aria-invalid:border-danger"

interface FieldOptions<M> {
  readonly name: string
  readonly label: string
  readonly value: string
  readonly error?: string | undefined
  readonly onUpdate: (value: string) => M
}

export const TextArea = <M>(
  h: Html.H<M>,
  options: FieldOptions<M> & {
    readonly placeholder?: string | undefined
    readonly maxLength?: number | undefined
  },
) =>
  Field(h, {
    key: options.name,
    props: { invalid: options.error !== undefined },
    view: (field) =>
      field.root(h.div.class(cn("grid gap-1.5"))).children(
        field.label(h.label.class(cn("font-head text-base font-semibold"))).children(options.label),
        field
          .control(h.textarea.class(cn(control, "field-sizing-content resize-none")))
          .attrs({
            rows: "3",
            placeholder: options.placeholder,
            maxlength: options.maxLength?.toString(),
          })
          .value(options.value)
          .on("input", ({ value }) => options.onUpdate(value)),
        field.error(h.p.class(cn("font-head text-label text-danger")))?.children(options.error),
      ),
  })

export const DateField = <M>(h: Html.H<M>, options: FieldOptions<M>) =>
  Field(h, {
    key: options.name,
    props: { invalid: options.error !== undefined },
    view: (field) =>
      field.root(h.div.class(cn("grid gap-1.5"))).children(
        field.label(h.label.class(cn("font-head text-base font-semibold"))).children(options.label),
        Input(h, {
          element: field.control(h.input),
          props: { value: options.value },
          onUpdate: ({ value }) => options.onUpdate(value),
        })
          .class(cn(control, "appearance-none"))
          .attr("type", "date"),
        field.error(h.p.class(cn("font-head text-label text-danger")))?.children(options.error),
      ),
  })
