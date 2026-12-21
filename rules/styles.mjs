const isCn = (n) =>
  n?.type === "CallExpression" && n.callee.type === "Identifier" && n.callee.name === "cn"
const isStatic = (n) =>
  n.type === "Literal" ||
  (n.type === "TemplateLiteral" && !n.expressions.length) ||
  (n.type === "ConditionalExpression" && isStatic(n.consequent) && isStatic(n.alternate)) ||
  (n.type === "LogicalExpression" && isStatic(n.right))
const LAYOUT =
  /^(?:[a-z-]+:)*-?(?:m[trblxyse]?-|w-|min-w-|max-w-|flex-1|grow|shrink|basis-|self-|justify-self-|col-|row-|order-)/
const classes = {
  meta: {
    type: "problem",
    schema: [{ type: "object", properties: { forwarding: { type: "boolean" } } }],
  },
  create: (context) => ({
    CallExpression(n) {
      const name =
        n.callee.type === "MemberExpression" && !n.callee.computed ? n.callee.property.name : null
      if (name === "class" && !(n.arguments.length === 1 && isCn(n.arguments[0])))
        context.report({
          node: n.callee.property,
          message: 'Write .class(cn("...")) so the design linter can read it.',
        })
      if (name === "style")
        context.report({ node: n.callee.property, message: "No inline styles. Use a theme class." })
      if (isCn(n) && !context.options[0]?.forwarding)
        for (const a of n.arguments)
          if (!isStatic(a))
            context.report({
              node: a,
              message:
                "Class names must be written out in full. Pick between whole strings instead of building one.",
            })
    },
    Property(n) {
      if (n.key.name !== "class" || n.parent.parent?.type !== "CallExpression") return
      const callee = n.parent.parent.callee
      if (callee.type !== "Identifier" || !/^[A-Z]/.test(callee.name)) return
      const parts = isCn(n.value)
        ? n.value.arguments
            .filter((a) => typeof a.value === "string")
            .flatMap((a) => a.value.split(/\s+/))
        : null
      if (!parts) context.report({ node: n, message: 'Write class: cn("...").' })
      else
        for (const c of parts)
          if (!LAYOUT.test(c))
            context.report({
              node: n,
              message: `"${c}" restyles ${callee.name}. Only position it here, or add a variant to ${callee.name}.`,
            })
    },
  }),
}
export default { meta: { name: "style" }, rules: { classes } }
