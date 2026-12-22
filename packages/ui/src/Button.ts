import type { Html } from "effect/ui/html"
import { type ButtonElement, type ButtonProps, Button as KitButton } from "effect/ui/kit"
import { cn } from "./cn.ts"

const variants = {
  main: "min-h-12 rounded-lg bg-amber px-4.5 text-control text-on-amber",
  plain: "min-h-12 rounded-lg border border-edge px-4.5 text-control text-ink",
  link: "min-h-11 text-base text-amber-ink",
  chip: "min-h-11 rounded-lg border border-edge px-3.5 text-base text-ink",
  danger: "min-h-11 text-base text-danger",
  onDark: "min-h-11 text-base text-on-top",
  add: "size-16 rounded-2xl bg-amber text-on-amber shadow-lg",
} as const

export const Button = <M>(
  h: Html.H<M>,
  options: {
    readonly variant: keyof typeof variants
    readonly class?: string | undefined
    readonly element?: ButtonElement<M> | undefined
    readonly props?: ButtonProps | undefined
    readonly onPress?: NoInfer<M> | undefined
  },
) =>
  KitButton<M>(h, {
    element: options.element,
    props: options.props,
    onPress: options.onPress,
  }).class(
    cn(
      "inline-flex items-center justify-center gap-2 font-head font-semibold active:opacity-70 data-disabled:opacity-45",
      variants[options.variant],
      options.class,
    ),
  )
