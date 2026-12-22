import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { Dialog } from "effect/ui/kit"
import { Button } from "./Button.ts"
import { cn } from "./cn.ts"

export const Sheet = <M, R = never>(
  h: Html.H<M>,
  options: {
    readonly name: string
    readonly title: string
    readonly open: boolean
    readonly onClose: M
    readonly body: () => View.Content<M, R> | false
  },
) =>
  Dialog(h, {
    key: options.name,
    props: { open: options.open },
    onEmit: {
      RequestedOpen: () => undefined,
      RequestedClose: () => options.onClose,
      Settled: () => undefined,
    },
    view: (dialog) =>
      h.div(
        dialog
          .portal(h.div)
          ?.children(
            dialog.backdrop(
              h.div.class(
                cn(
                  "fixed inset-0 bg-shade transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0",
                ),
              ),
            ),
            dialog
              .viewport(h.div.class(cn("fixed inset-0 grid items-end justify-items-center")))
              .children(
                dialog
                  .popup(
                    h.div.class(
                      cn(
                        "grid max-h-full w-full max-w-xl gap-5 overflow-y-auto rounded-t-2xl bg-page px-5 pt-3 pb-safe outline-none transition-transform duration-200 ease-out data-ending-style:translate-y-full data-starting-style:translate-y-full motion-reduce:transition-none",
                      ),
                    ),
                  )
                  .children(
                    h.div
                      .class(cn("flex items-center justify-between gap-4"))
                      .children(
                        dialog
                          .title(h.h2.class(cn("font-head text-heading font-bold")))
                          .children(options.title),
                        Button(h, { variant: "link", element: dialog.close(h.button) }).children(
                          "Close",
                        ),
                      ),
                    options.body(),
                  ),
              ),
          ),
      ),
  })
