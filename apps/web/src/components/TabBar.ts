import { Button } from "@ncoer/ui/Button"
import { cn } from "@ncoer/ui/cn"
import { Icon } from "@ncoer/ui/Icon"
import { Schema } from "effect"
import type { Html } from "effect/ui/html"
import { type IconNode, ListChecks, NotebookPen, Plus } from "lucide"

export const Tab = Schema.Literals(["log", "bullets"])
export type Tab = typeof Tab.Type

export const TabBar = <M>(
  h: Html.H<M>,
  options: { readonly tab: Tab; readonly onTab: (tab: Tab) => M; readonly onAdd: M },
) => {
  const tabButton = (tab: Tab, name: string, icon: IconNode) =>
    h.button
      .class(
        cn(
          "grid min-h-15 content-center justify-items-center gap-0.5 font-head text-label font-semibold text-soft aria-[current=page]:text-ink",
        ),
      )
      .attrs({ type: "button", "aria-current": options.tab === tab ? "page" : undefined })
      .on("click", options.onTab(tab))
      .children(Icon(h, icon), name)
  return h.nav
    .class(cn("fixed inset-x-0 bottom-0 border-t border-line bg-page pb-bar"))
    .attr("aria-label", "Main")
    .children(
      h.div
        .class(cn("mx-auto grid max-w-md grid-cols-3"))
        .children(
          tabButton("log", "Log", NotebookPen),
          h.div
            .class(cn("-mt-5 flex justify-center"))
            .children(
              Button(h, { variant: "add", onPress: options.onAdd })
                .attr("aria-label", "Add to your journal")
                .children(Icon(h, Plus)),
            ),
          tabButton("bullets", "Bullets", ListChecks),
        ),
    )
}
