import "@fontsource/barlow-condensed/latin-600.css"
import "@fontsource/barlow-condensed/latin-700.css"
import "@fontsource/source-serif-4/latin-400.css"
import "@fontsource/source-serif-4/latin-600.css"
import "./styles.css"
import { BrowserKeyValueStore } from "@effect/platform-browser"
import { ConfigProvider, Effect, Layer } from "effect"
import { BrowserHost } from "effect/ui/html"
import { App } from "./App.ts"

const layerPlatform = Layer.mergeAll(
  BrowserKeyValueStore.layerLocalStorage,
  ConfigProvider.layer(
    ConfigProvider.fromUnknown({ SERVER_URL: import.meta.env["VITE_SERVER_URL"] }),
  ),
)

const Main = BrowserHost.mount(App, {}, document.body).pipe(Layer.provide(layerPlatform))

Layer.launch(Main).pipe(Effect.runFork)
