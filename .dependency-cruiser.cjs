const only = (name, from, to) => ({
  name,
  severity: "error",
  from: { path: from, pathNot: "\\.test\\.ts$" },
  to: { path: "^(apps|packages)/", pathNot: `^(${to})` },
})

module.exports = {
  forbidden: [
    { name: "no-loops", severity: "error", from: {}, to: { circular: true } },
    {
      name: "must-resolve",
      severity: "error",
      from: {},
      to: { couldNotResolve: true, pathNot: "^cloudflare:" },
    },
    only("domain-stands-alone", "^packages/domain/", "packages/domain/"),
    only("ui-knows-no-app", "^packages/ui/", "packages/ui/"),
    only("sync-reads-domain", "^packages/sync/", "packages/(sync|domain)/"),
    only("server-reads-domain", "^apps/server/", "(apps/server|packages/domain)/"),
    only("desktop-stands-alone", "^apps/desktop/", "apps/desktop/"),
    only("mobile-wraps-web", "^apps/mobile/", "apps/(mobile|web/src/main\\.ts)"),
    {
      name: "queries-below-components",
      severity: "error",
      from: { path: "^apps/web/src/[^/]+/queries/" },
      to: { path: "^apps/web/src/([^/]+/components|pages)/" },
    },
    {
      name: "features-stay-apart",
      severity: "error",
      from: { path: "^apps/web/src/(?!pages/|components/|domain/)([^/]+)/" },
      to: { path: "^apps/web/src/[^/]+/", pathNot: "^apps/web/src/($1|components|domain)/" },
    },
    {
      name: "only-app-imports-pages",
      severity: "error",
      from: { path: "^apps/web/src/", pathNot: "^apps/web/src/(App\\.ts|pages/)" },
      to: { path: "^apps/web/src/pages/" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "/(dist|android)/" },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "types", "default"],
      extensions: [".ts", ".js", ".mjs"],
    },
  },
}
