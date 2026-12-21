import type { Html } from "effect/ui/html"
import type { IconNode } from "lucide"
import { cn } from "./cn.ts"

export const Icon = <M>(h: Html.H<M>, icon: IconNode, options?: { readonly filled: boolean }) =>
  h.svg
    .class(cn("size-6 shrink-0"))
    .attrs({
      viewBox: "0 0 24 24",
      fill: options?.filled === true ? "currentColor" : "none",
      stroke: "currentColor",
      "stroke-width": "2",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
    })
    .children(
      icon.map(([tag, attributes]) =>
        h
          .el(tag)
          .attrs(
            Object.fromEntries(
              Object.entries(attributes).map(([name, value]) => [name, String(value)]),
            ),
          ),
      ),
    )
