import { layerJournal } from "@ncoer/sync/Journal"
import { cn } from "@ncoer/ui/cn"
import { Schema } from "effect"
import { Component, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { JournalPage } from "./pages/JournalPage.ts"

const AppMessage = UiSchema.TaggedEnum({ FailedOpenJournal: {} })

const AppNoDeps = Html.component({
  name: "App",
  model: Schema.Struct({ damaged: Schema.Boolean }),
  message: AppMessage,
}).make({
  init: () => ({ damaged: false }),
  update: { FailedOpenJournal: () => ({ damaged: true }) },
  view: (h, { damaged }) =>
    damaged
      ? h.main
          .class(cn("mx-auto grid max-w-xl gap-3 px-5 pt-10"))
          .children(
            h.h1.class(cn("font-head text-title font-bold")).children("Your journal didn’t open"),
            h.p("Nothing has been erased or overwritten. Close the app and open it again."),
          )
      : h.div(JournalPage(h, {})),
})

export const App = Component.provide(AppNoDeps, layerJournal, {
  onFailure: () => AppMessage.FailedOpenJournal(),
})
