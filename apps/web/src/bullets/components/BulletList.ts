import { Accomplishment, AccomplishmentId } from "@ncoer/domain/Accomplishment"
import { BlockId, blocks } from "@ncoer/domain/Block"
import { type Stage, stageOf, wordingOf } from "@ncoer/domain/Bullet"
import { fitsClaude } from "@ncoer/domain/Writing"
import { Button } from "@ncoer/ui/Button"
import { cn } from "@ncoer/ui/cn"
import { Icon } from "@ncoer/ui/Icon"
import { Toggle } from "@ncoer/ui/Toggle"
import { Option, Schema } from "effect"
import { Component, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { Sparkles, Star } from "lucide"
import { WritingProblem } from "#bullets/commands/AskClaude"
import { ClaudeNote } from "#bullets/components/ClaudeNote"
import { ListBullets } from "#bullets/queries/ListBullets"

const BulletListMessage = UiSchema.TaggedEnum({
  ClickedBullet: { entry: Accomplishment },
  ClickedStar: { id: AccomplishmentId, starred: Schema.Boolean },
  ClickedBlock: { block: BlockId },
  CompletedScroll: {},
  ClickedWriteAll: { entries: Schema.NonEmptyArray(Accomplishment) },
  ClickedStop: {},
})

const BulletListEvents = UiSchema.TaggedEnum({
  Opened: { entry: Accomplishment },
  Starred: { id: AccomplishmentId, starred: Schema.Boolean },
  RequestedWriting: { entries: Schema.NonEmptyArray(Accomplishment) },
  RequestedStop: {},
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

const count = (entries: number) => (entries === 1 ? "1 entry" : `${entries} entries`)
const bullets = (written: number) => (written === 1 ? "1 bullet" : `${written} bullets`)

const attention: Partial<Record<Stage, string>> = {
  suggested: "Check this one",
  changed: "Check again. You edited the entry.",
}

const writingPanel = (
  h: H,
  { waiting, problem }: Batch,
  entries: ReadonlyArray<Accomplishment>,
) => {
  if (waiting > 0)
    return h.section
      .class(cn("grid gap-3 pt-7"))
      .attr("role", "status")
      .children(
        h.h2.class(cn("font-head text-heading font-bold")).children(`Writing ${bullets(waiting)}`),
        h.p("This can take a minute. You can keep using the app."),
        Button(h, { variant: "plain", onPress: BulletListMessage.ClickedStop() }).children("Stop"),
      )
  const [first, ...rest] = entries.filter(
    (entry) => stageOf(entry) === "unwritten" && fitsClaude(entry),
  )
  return (
    first !== undefined &&
    h.section.class(cn("grid gap-3 pt-7")).children(
      Button(h, {
        variant: "main",
        class: cn("w-full"),
        onPress: BulletListMessage.ClickedWriteAll({ entries: [first, ...rest] }),
      }).children(Icon(h, Sparkles), `Write ${bullets(rest.length + 1)}`),
      ClaudeNote(h, { problem, sends: `what you wrote in ${count(rest.length + 1)}` }),
    )
  )
}

const checkPanel = (h: H, entries: ReadonlyArray<Accomplishment>) => {
  const toCheck = entries.filter((entry) => stageOf(entry) === "suggested")
  const [first] = toCheck
  return (
    first !== undefined &&
    h.section.class(cn("grid gap-3 pt-7")).children(
      h.h2.class(cn("font-head text-heading font-bold")).children(`${toCheck.length} to check`),
      h.p("Make sure each one is true before your rater sees it."),
      Button(h, {
        variant: "main",
        class: cn("w-full"),
        onPress: BulletListMessage.ClickedBullet({ entry: first }),
      }).children(toCheck.length === 1 ? "Check it" : "Check the next one"),
    )
  )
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
          attention[stageOf(entry)] !== undefined &&
            h.span
              .class(cn("font-head font-semibold text-amber-ink"))
              .children(attention[stageOf(entry)]),
        ),
      Toggle(h, {
        variant: "star",
        pressed: entry.starred,
        onToggle: (starred) => BulletListMessage.ClickedStar({ id: entry.id, starred }),
      })
        .attr("aria-label", "Star this bullet")
        .children(Icon(h, Star, { filled: entry.starred })),
    )

const Batch = Schema.Struct({ waiting: Schema.Int, problem: Schema.NullOr(WritingProblem) })
type Batch = typeof Batch.Type

const BulletListNoDeps = Html.component({
  name: "BulletList",
  props: Schema.Struct({ batch: Batch }),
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
    ClickedWriteAll: ($, { entries }) => $.emit(BulletListEvents.RequestedWriting({ entries })),
    ClickedStop: ($) => $.emit(BulletListEvents.RequestedStop()),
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
        checkPanel(h, entries),
        writingPanel(h, h.props.batch, entries),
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
