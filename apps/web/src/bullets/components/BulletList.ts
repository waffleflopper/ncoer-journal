import { Accomplishment, AccomplishmentId } from "@ncoer/domain/Accomplishment"
import { BlockId, blocks } from "@ncoer/domain/Block"
import { stageOf, wordingOf } from "@ncoer/domain/Bullet"
import { cn } from "@ncoer/ui/cn"
import { Icon } from "@ncoer/ui/Icon"
import { Toggle } from "@ncoer/ui/Toggle"
import { Option, Schema } from "effect"
import { Component, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { Star } from "lucide"
import { ListBullets } from "#bullets/queries/ListBullets"

const BulletListMessage = UiSchema.TaggedEnum({
  ClickedBullet: { entry: Accomplishment },
  ClickedStar: { id: AccomplishmentId, starred: Schema.Boolean },
  ClickedBlock: { block: BlockId },
  CompletedScroll: {},
})

const BulletListEvents = UiSchema.TaggedEnum({
  Opened: { entry: Accomplishment },
  Starred: { id: AccomplishmentId, starred: Schema.Boolean },
})

type H = Html.H<typeof BulletListMessage.Type>

const sectionOf: Record<BlockId, ReturnType<typeof makeRef>> = {
  character: makeRef("character"),
  presence: makeRef("presence"),
  intellect: makeRef("intellect"),
  leads: makeRef("leads"),
  develops: makeRef("develops"),
  achieves: makeRef("achieves"),
}

function makeRef(block: BlockId) {
  return Html.ref(`Bullets-${block}`, "section")
}

const byBlock = (entries: ReadonlyArray<Accomplishment>) => {
  const written = entries.flatMap((entry) =>
    Option.match(wordingOf(entry), {
      onNone: () => [],
      onSome: (wording) => [{ entry, wording }],
    }),
  )
  const starredFirst = [
    ...written.filter(({ entry }) => entry.starred),
    ...written.filter(({ entry }) => !entry.starred),
  ]
  return blocks.map((block) => ({
    ...block,
    bullets: starredFirst.filter(({ wording }) => wording.block === block.id),
  }))
}

const heading = (empty: number) => {
  if (empty === blocks.length) return "No bullets yet"
  return empty === 0 ? "Every block has a bullet" : `${empty} of 6 blocks still empty`
}

const bulletRow = (h: H, entry: Accomplishment, text: string) =>
  h.li
    .key(entry.id)
    .class(cn("flex border-b border-line"))
    .children(
      h.button
        .class(cn("grid flex-1 content-start gap-1 py-3 text-start active:opacity-60"))
        .attr("type", "button")
        .on("click", BulletListMessage.ClickedBullet({ entry }))
        .children(
          h.span.class(cn("wrap-anywhere")).children(text),
          stageOf(entry) === "changed" &&
            h.span
              .class(cn("font-head font-semibold text-amber-ink"))
              .children("Check again. You edited the entry."),
        ),
      Toggle(h, {
        variant: "star",
        pressed: entry.starred,
        onToggle: (starred) => BulletListMessage.ClickedStar({ id: entry.id, starred }),
      })
        .attr("aria-label", "Star this bullet")
        .children(Icon(h, Star, { filled: entry.starred })),
    )

const BulletListNoDeps = Html.component({
  name: "BulletList",
  model: Schema.Struct({}),
  message: BulletListMessage,
  events: BulletListEvents,
  queries: { entries: { query: ListBullets, args: () => ({}) } },
}).make({
  init: () => ({}),
  update: {
    ClickedBullet: ($, { entry }) => $.emit(BulletListEvents.Opened({ entry })),
    ClickedStar: ($, { id, starred }) => $.emit(BulletListEvents.Starred({ id, starred })),
    ClickedBlock: ($, { block }) =>
      $.run(
        HtmlCommand.scrollIntoView(sectionOf[block], () => BulletListMessage.CompletedScroll()),
      ),
    CompletedScroll: ($) => $.model,
  },
  view: (h) => {
    if (h.queries.entries._tag !== "Success") return h.div()
    const entries = h.queries.entries.value
    const sections = byBlock(entries)
    const unwritten = entries.filter((entry) => stageOf(entry) === "unwritten")
    return h.div(
      h.header.class(cn("bg-top pt-safe pb-4 text-on-top")).children(
        h.div.class(cn("mx-auto grid max-w-xl gap-3.5 px-5")).children(
          h.h1
            .class(cn("font-head text-title font-bold"))
            .children(heading(sections.filter(({ bullets }) => bullets.length === 0).length)),
          h.ul.class(cn("grid grid-cols-3 gap-2")).children(
            sections.map(({ id, name, bullets }) =>
              h.li.key(id).children(
                h.button
                  .class(
                    cn(
                      "min-h-16 w-full rounded-lg border px-3 py-2 text-start font-head text-base font-semibold active:opacity-70",
                      bullets.length === 0
                        ? "border-dashed border-amber"
                        : "border-transparent bg-top-raised",
                    ),
                  )
                  .attr("type", "button")
                  .on("click", BulletListMessage.ClickedBlock({ block: id }))
                  .children(
                    h.b.class(cn("block text-heading")).children(String(bullets.length)),
                    name,
                  ),
              ),
            ),
          ),
        ),
      ),
      h.main.class(cn("mx-auto max-w-xl px-5 pb-past-bar")).children(
        entries.length === 0 &&
          h.section
            .class(cn("grid gap-3 pt-7"))
            .children(
              h.h2.class(cn("font-head text-heading font-bold")).children("Log something first"),
              h.p(
                "Write what you did in plain words. Then come back here and turn it into a bullet.",
              ),
            ),
        unwritten.length > 0 &&
          h.section.class(cn("pt-7")).children(
            h.h2
              .class(cn("border-b border-line pb-2 font-head text-heading font-bold"))
              .children("Not written yet"),
            h.ul(
              unwritten.map((entry) =>
                h.li
                  .key(entry.id)
                  .class(cn("border-b border-line"))
                  .children(
                    h.button
                      .class(cn("grid w-full gap-1 py-3 text-start active:opacity-60"))
                      .attr("type", "button")
                      .on("click", BulletListMessage.ClickedBullet({ entry }))
                      .children(
                        h.span.class(cn("wrap-anywhere")).children(entry.what),
                        entry.impact === "" &&
                          h.span
                            .class(cn("font-head font-semibold text-amber-ink"))
                            .children("No impact yet"),
                      ),
                  ),
              ),
            ),
          ),
        entries.length > 0 &&
          sections.map(({ id, name, hint, bullets }) =>
            h.section
              .key(id)
              .ref(sectionOf[id])
              .class(cn("scroll-mt-safe pt-7"))
              .children(
                h.h2.class(cn("font-head text-heading font-bold")).children(name),
                h.p.class(cn("border-b border-line pb-2 text-label text-soft")).children(hint),
                bullets.length === 0
                  ? h.p.class(cn("py-3 text-soft")).children("Nothing here yet.")
                  : h.ul(bullets.map(({ entry, wording }) => bulletRow(h, entry, wording.text))),
              ),
          ),
      ),
    )
  },
})

export const BulletList = BulletListNoDeps.pipe(Component.provide([ListBullets.layer]))
