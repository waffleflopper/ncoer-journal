import type { Html } from "effect/ui/html"
import { Toggle as KitToggle } from "effect/ui/kit"
import { cn } from "./cn.ts"

const variants = {
  chip: "min-h-12 rounded-lg border border-edge px-1.5 text-base aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-page",
  chipHinted:
    "min-h-12 rounded-lg border border-dashed border-amber px-1.5 text-base aria-pressed:border-solid aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-page",
  star: "size-12 shrink-0 text-soft aria-pressed:text-amber-ink",
} as const

export const Toggle = <M>(
  h: Html.H<M>,
  options: {
    readonly variant: keyof typeof variants
    readonly pressed: boolean
    readonly onToggle: (pressed: boolean) => NoInfer<M>
  },
) =>
  KitToggle<M>(h, {
    props: { pressed: options.pressed },
    onToggle: ({ pressed }) => options.onToggle(pressed),
  }).class(
    cn(
      "inline-flex items-center justify-center font-head font-semibold active:opacity-70",
      variants[options.variant],
    ),
  )
