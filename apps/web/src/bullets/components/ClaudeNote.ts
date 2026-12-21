import { cn } from "@ncoer/ui/cn"
import type { Html } from "effect/ui/html"
import type { WritingProblem } from "#bullets/commands/AskClaude"

const problems: Record<WritingProblem, string> = {
  noConnection: "You need a connection to write bullets. Your entries are safe.",
  busy: "Claude is busy. Try again in a minute.",
  notSetUp: "Claude isn’t set up yet. You can still write bullets yourself.",
  refused:
    "Claude wouldn’t write this. Check the wording. If you asked for several, try them one at a time.",
  failed: "That didn’t work. Try again.",
}

export const ClaudeNote = <M>(
  h: Html.H<M>,
  options: { readonly problem: WritingProblem | null; readonly sends: string },
) =>
  h.div
    .class(cn("grid gap-2"))
    .children(
      options.problem !== null &&
        h.p.class(cn("text-danger")).attr("role", "alert").children(problems[options.problem]),
      h.p
        .class(cn("text-label text-soft"))
        .children(`Sends ${options.sends} to Claude, an AI service.`),
    )
