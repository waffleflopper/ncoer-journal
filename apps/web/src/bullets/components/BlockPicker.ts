import { type BlockId, blockName, blocks } from "@ncoer/domain/Block"
import type { Written } from "@ncoer/domain/Bullet"
import { cn } from "@ncoer/ui/cn"
import { Toggle } from "@ncoer/ui/Toggle"
import type { Html } from "effect/ui/html"

const groups = [
  { name: "Attributes", blocks: blocks.slice(0, 3) },
  { name: "Competencies", blocks: blocks.slice(3) },
]

export const BlockPicker = <M>(
  h: Html.H<M>,
  options: {
    readonly value: BlockId | null
    readonly missing: boolean
    readonly suggested: Pick<Written, "block" | "alsoFits" | "why"> | null
    readonly onPick: (block: BlockId) => M
  },
) => {
  const { value, suggested } = options
  const why = suggested !== null && suggested.block === value ? suggested.why : ""
  const alsoFits = suggested === null || suggested.alsoFits === value ? null : suggested.alsoFits
  return h.div
    .class(cn("grid gap-1.5"))
    .attrs({ role: "group", "aria-labelledby": "where-it-goes" })
    .children(
      h.p
        .class(cn("font-head text-base font-semibold"))
        .attr("id", "where-it-goes")
        .children("Where it goes"),
      groups.map((group) =>
        h.div
          .key(group.name)
          .class(cn("grid gap-1.5"))
          .children(
            h.p.class(cn("text-label text-soft")).children(group.name),
            h.div.class(cn("grid grid-cols-3 gap-2")).children(
              group.blocks.map(({ id, name }) =>
                Toggle(h, {
                  variant: id === alsoFits ? "chipHinted" : "chip",
                  pressed: value === id,
                  onToggle: () => options.onPick(id),
                })
                  .key(id)
                  .children(name),
              ),
            ),
          ),
      ),
      options.missing
        ? h.p
            .class(cn("font-head text-label text-danger"))
            .attr("role", "alert")
            .children("Pick the one it supports best.")
        : h.p
            .class(cn("text-label text-soft"))
            .children(
              why ||
                (blocks.find(({ id }) => id === value)?.hint ?? "Pick the one it supports best."),
            ),
      alsoFits !== null &&
        h.p
          .class(cn("text-label text-soft"))
          .children(`It could also go under ${blockName[alsoFits]}.`),
    )
}
