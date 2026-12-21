const REASON = /^\s*(WHY|SOURCE|LIMIT): \S.{19,}/s
const rule = {
  meta: { type: "problem", schema: [] },
  create: (context) => ({
    Program() {
      const seen = context.sourceCode.getAllComments()
      let group = []
      const judge = () => {
        if (!group.length) return
        const text = group.map((c) => c.value).join(" ")
        if (group[0].type === "Shebang") return
        if (group.some((c) => c.type === "Block"))
          context.report({
            loc: group[0].loc,
            message:
              "No block or JSDoc comments. Rename the code so it explains itself, or use // WHY:",
          })
        else if (!REASON.test(text))
          context.report({
            loc: group[0].loc,
            message:
              "Comments must give a reason the code cannot show. Delete it, or start it with WHY:, SOURCE: or LIMIT:",
          })
        else if (group.length > 3)
          context.report({
            loc: group[0].loc,
            message: "Keep a comment to three lines. Longer reasoning belongs in docs/decisions.",
          })
      }
      for (const c of seen) {
        const last = group.at(-1)
        if (
          last &&
          c.type === "Line" &&
          last.type === "Line" &&
          c.loc.start.line === last.loc.end.line + 1
        )
          group.push(c)
        else {
          judge()
          group = [c]
        }
      }
      judge()
    },
  }),
}
export default { meta: { name: "house" }, rules: { "comments-explain-why": rule } }
