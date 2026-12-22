import { Accomplishment, byMonth, recentMonths } from "@ncoer/domain/Accomplishment"
import { dayNumber, monthName, weekday } from "@ncoer/domain/Day"
import { Button } from "@ncoer/ui/Button"
import { cn } from "@ncoer/ui/cn"
import { Schema } from "effect"
import { Component, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { ListAccomplishments } from "#accomplishments/queries/ListAccomplishments"

const entriesPerStep = 100

const LogListMessage = UiSchema.TaggedEnum({
  ClickedEntry: { entry: Accomplishment },
  ClickedOlder: {},
})

const LogListEvents = UiSchema.TaggedEnum({
  Opened: { entry: Accomplishment },
})

const entryRow = (h: Html.H<typeof LogListMessage.Type>, entry: Accomplishment) =>
  h.li
    .key(entry.id)
    .class(cn("flex border-b border-line"))
    .children(
      h.time
        .class(cn("w-12 shrink-0 pt-3 font-head text-label font-semibold text-soft"))
        .attr("datetime", entry.date)
        .children(
          h.b.class(cn("block text-heading text-ink")).children(dayNumber(entry.date)),
          weekday(entry.date),
        ),
      h.button
        .class(cn("grid flex-1 gap-1 py-3 text-start active:opacity-60"))
        .attr("type", "button")
        .on("click", LogListMessage.ClickedEntry({ entry }))
        .children(
          h.span.class(cn("font-semibold wrap-anywhere")).children(entry.what),
          entry.impact === ""
            ? h.span.class(cn("font-head font-semibold text-amber-ink")).children("Add the impact")
            : h.span.class(cn("wrap-anywhere text-soft")).children(entry.impact),
        ),
    )

const LogListNoDeps = Html.component({
  name: "LogList",
  model: Schema.Struct({ atLeast: Schema.Int }),
  message: LogListMessage,
  events: LogListEvents,
  queries: { entries: { query: ListAccomplishments, args: () => ({}) } },
}).make({
  init: () => ({ atLeast: entriesPerStep }),
  update: {
    ClickedEntry: ($, { entry }) => $.emit(LogListEvents.Opened({ entry })),
    ClickedOlder: ($) => $.evolve({ atLeast: $.model.atLeast + entriesPerStep }),
  },
  view: (h, { atLeast }) => {
    if (h.queries.entries._tag !== "Success") return h.div()
    const months = byMonth(h.queries.entries.value)
    const shown = recentMonths(months, atLeast)
    if (months.length === 0)
      return h.section
        .class(cn("grid gap-3 pt-10"))
        .children(
          h.h2.class(cn("font-head text-title font-bold")).children("Start with last week"),
          h.p("What’s one thing you got done? Log it while you still remember the numbers."),
        )
    return h.div(
      shown.map(({ month, entries }) =>
        h.section
          .key(month)
          .class(cn("pt-7"))
          .children(
            h.h2
              .class(cn("border-b border-line pb-2 font-head text-heading font-bold"))
              .children(monthName(month)),
            h.ul(entries.map((entry) => entryRow(h, entry))),
          ),
      ),
      shown.length < months.length &&
        h.div.class(cn("pt-7")).children(
          Button(h, {
            variant: "plain",
            class: cn("w-full"),
            onPress: LogListMessage.ClickedOlder(),
          }).children("Show older entries"),
        ),
    )
  },
})

export const LogList = LogListNoDeps.pipe(Component.provide([ListAccomplishments.layer]))
