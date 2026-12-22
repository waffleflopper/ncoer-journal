import { type ChildProcess, spawn } from "node:child_process"
import { mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { FakeClaude } from "./claude.ts"

const address = "http://127.0.0.1:46787"

const answers = () =>
  fetch(address).then(
    () => true,
    () => false,
  )

const until = async (condition: () => Promise<boolean>) => {
  for (let attempt = 0; attempt < 150; attempt++) {
    if (await condition()) return
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error("The sync server did not change state in 30 seconds")
}

export class SyncServer {
  readonly storage = mkdtempSync(join(tmpdir(), "ncoer-sync-"))
  readonly #logFile = join(import.meta.dirname, "../evidence/server.log")
  #process: ChildProcess | undefined

  async start() {
    mkdirSync(join(import.meta.dirname, "../evidence"), { recursive: true })
    const log = openSync(this.#logFile, "w")
    this.#process = spawn(
      "pnpm",
      [
        "exec",
        "wrangler",
        "dev",
        "--persist-to",
        this.storage,
        "--show-interactive-dev-session=false",
        "--var",
        `ANTHROPIC_BASE_URL:${FakeClaude.address}`,
        "ANTHROPIC_API_KEY:not-a-real-key",
      ],
      {
        cwd: join(import.meta.dirname, "../apps/server"),
        env: { ...process.env, WRANGLER_SEND_METRICS: "false", WRANGLER_HIDE_BANNER: "true" },
        stdio: ["ignore", log, log],
        detached: true,
      },
    )
    await until(answers)
  }

  async stop() {
    const pid = this.#process?.pid
    if (pid === undefined) return
    process.kill(-pid, "SIGTERM")
    this.#process = undefined
    await until(async () => !(await answers()))
  }

  log() {
    return readFileSync(this.#logFile, "utf8")
  }

  storedBytes() {
    const files = readdirSync(this.storage, { recursive: true, withFileTypes: true })
    return Buffer.concat(
      files
        .filter((file) => file.isFile())
        .map((file) => readFileSync(join(file.parentPath, file.name))),
    )
  }

  async dispose() {
    await this.stop()
    rmSync(this.storage, { recursive: true, force: true })
  }
}
