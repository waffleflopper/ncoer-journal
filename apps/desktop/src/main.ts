import { join, normalize, sep } from "node:path"
import { pathToFileURL } from "node:url"
import { app, BrowserWindow, net, protocol, session } from "electron"

const web = join(import.meta.dirname, "web")
const origin = "app://journal"
const server = import.meta.env["VITE_SERVER_URL"] ?? ""

const policy = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  `connect-src 'self' ${server} ${server.replace(/^http/, "ws")}`,
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ")

protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } },
])

const fileFor = (url: string) => {
  const { pathname } = new URL(url)
  const file = normalize(join(web, pathname === "/" ? "index.html" : decodeURIComponent(pathname)))
  return file.startsWith(web + sep) ? file : undefined
}

const serveApp = () =>
  protocol.handle("app", (request) => {
    const file = fileFor(request.url)
    return file === undefined
      ? new Response("Not found", { status: 404 })
      : net.fetch(pathToFileURL(file).href)
  })

const lockDown = () => {
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, reply) =>
    reply(false),
  )
  session.defaultSession.webRequest.onHeadersReceived((details, reply) =>
    reply({
      responseHeaders: { ...details.responseHeaders, "Content-Security-Policy": [policy] },
    }),
  )
}

const openWindow = () => {
  const window = new BrowserWindow({
    width: 480,
    height: 900,
    minWidth: 360,
    title: "NCOER Journal",
    autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  })
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }))
  window.webContents.on("will-navigate", (event) => {
    if (!event.url.startsWith(origin)) event.preventDefault()
  })
  void window.loadURL(`${origin}/`)
}

void app.whenReady().then(() => {
  lockDown()
  serveApp()
  openWindow()
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) openWindow()
  })
})

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit()
})
