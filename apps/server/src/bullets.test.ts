import { entriesPerRequest, longestNote, type WriteRequest } from "@ncoer/domain/Writing"
import { Schema } from "effect"
import { assert, describe, it, vi } from "vitest"
import { bulletsHandler } from "./bullets.ts"

const asJson = Schema.encodeSync(Schema.fromJsonString(Schema.Unknown))
const fromJson = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Any))

const note = {
  what: "Ran the range for 42 people",
  impact: "40 qualified",
  block: null,
  rework: null,
}
const oneNote: WriteRequest = { form: "9-2", notes: [note] }
const comment = {
  note: 1,
  text: "ran the range for\n 42 Soldiers; 40 qualified",
  block: "leads",
  also_fits: "achieves",
  why: "You directed people.",
  missing: "",
}

const message = (reply: unknown, stop_reason = "end_turn") =>
  Response.json({
    id: "msg_1",
    type: "message",
    role: "assistant",
    model: "claude-opus-5-5",
    content: [{ type: "text", text: typeof reply === "string" ? reply : asJson(reply) }],
    stop_reason,
    stop_sequence: null,
    usage: { input_tokens: 1, output_tokens: 1 },
  })

const problem = (status: number) =>
  Response.json(
    { type: "error", error: { type: "api_error", message: "no" } },
    { status, headers: { "retry-after-ms": "1" } },
  )

const server = (claude: (request: Request) => Response | Promise<Response>, apiKey = "key") => {
  const asked: Array<Request> = []
  const handler = bulletsHandler({
    apiKey,
    baseURL: "http://claude.test",
    fetch: async (url, init) => {
      const request = new Request(url, init)
      asked.push(request.clone())
      return claude(request)
    },
  })
  const post = (body: unknown, init: RequestInit = {}) =>
    handler(
      new Request("http://server.test/bullets", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "app://journal" },
        body: asJson(body),
        ...init,
      }),
    )
  return { asked, handler, post }
}

const answers = async (response: Response) => ({
  status: response.status,
  body: fromJson(await response.text()),
})

describe("asking Claude for bullets", () => {
  it("returns one tidy bullet for each note", async () => {
    const { asked, post } = server(() => message({ comments: [comment] }))
    assert.deepStrictEqual(await answers(await post(oneNote)), {
      status: 200,
      body: {
        bullets: [
          {
            text: "o ran the range for 42 Soldiers; 40 qualified",
            block: "leads",
            alsoFits: "achieves",
            why: "You directed people.",
            missing: "",
          },
        ],
      },
    })
    const sent = fromJson((await asked[0]?.text()) ?? "")
    assert.strictEqual(sent.model, "claude-opus-5-5")
    assert.strictEqual(sent.fallbacks, "default")
    assert.include(sent.system, "DA Form 2166-9-2")
    assert.deepStrictEqual(fromJson(sent.messages[0].content), [
      { note: 1, what: note.what, impact: note.impact },
    ])
    assert.deepStrictEqual(sent.output_config.format.schema.required, ["comments"])
  })

  it("keeps the block the NCO picked", async () => {
    const { post } = server(() => message({ comments: [{ ...comment, also_fits: "develops" }] }))
    const rework = { current: "o ran a range", change: "Make it shorter" }
    const { body } = await answers(
      await post({ form: "9-2", notes: [{ ...note, block: "develops", rework }] }),
    )
    assert.include(body.bullets[0], { block: "develops", alsoFits: null, why: "" })
  })

  it("writes sentences without an “o” for the SGM and CSM form", async () => {
    const { post } = server(() => message({ comments: [{ ...comment, text: "Ran a range." }] }))
    const { body } = await answers(await post({ ...oneNote, form: "9-3" }))
    assert.strictEqual(body.bullets[0].text, "Ran a range.")
  })

  it.for([
    ["a comment for no note", { comments: [{ ...comment, note: 2 }] }],
    ["two comments for one note", { comments: [comment, comment] }],
    ["a blank comment", { comments: [{ ...comment, text: " " }] }],
    ["a block that doesn’t exist", { comments: [{ ...comment, block: "luck" }] }],
    ["a cut-off reply", '{"comments":[{"note":1,"te'],
  ] as const)("refuses to use %s", async ([, reply]) => {
    const { post } = server(() => message(reply))
    assert.deepStrictEqual(await answers(await post(oneNote)), {
      status: 503,
      body: { _tag: "CannotWrite", reason: "failed" },
    })
  })

  it.for([
    ["refused", () => message("", "refusal")],
    ["refused", () => message("I can’t help with that", "refusal")],
    ["busy", () => problem(429)],
    ["busy", () => problem(529)],
    ["notSetUp", () => problem(401)],
    ["failed", () => problem(500)],
    ["failed", () => Promise.reject(new TypeError("no network"))],
  ] as const)("says %s when Claude does", async ([reason, claude]) => {
    const { asked, post } = server(claude)
    assert.deepStrictEqual((await answers(await post(oneNote))).body, {
      _tag: "CannotWrite",
      reason,
    })
    assert.isAtMost(asked.length, 2)
  })

  it("says it isn’t set up without a key, and asks nobody", async () => {
    const { asked, post } = server(() => message({ comments: [comment] }), "")
    assert.deepStrictEqual((await answers(await post(oneNote))).body, {
      _tag: "CannotWrite",
      reason: "notSetUp",
    })
    assert.lengthOf(asked, 0)
  })

  it.for([
    ["no notes", { form: "9-2", notes: [] }],
    ["too many notes", { form: "9-2", notes: Array(entriesPerRequest + 1).fill(note) }],
    ["a blank note", { form: "9-2", notes: [{ ...note, what: " \n" }] }],
    [
      "a note that is too long",
      { form: "9-2", notes: [{ ...note, what: "a".repeat(longestNote + 1) }] },
    ],
    ["an unknown form", { form: "9-9", notes: [note] }],
  ] as const)("turns away %s before Claude is asked", async ([, body]) => {
    const { asked, post } = server(() => message({ comments: [comment] }))
    assert.strictEqual((await post(body)).status, 400)
    assert.lengthOf(asked, 0)
  })

  it("stops asking Claude when the NCO presses Stop", async () => {
    const stopped = vi.fn()
    const stop = new AbortController()
    const { asked, post } = server(
      (request) =>
        new Promise((_, reject) =>
          request.signal.addEventListener("abort", () => {
            stopped()
            reject(request.signal.reason)
          }),
        ),
    )
    const response = post(oneNote, { signal: stop.signal })
    await vi.waitUntil(() => asked.length === 1)
    stop.abort()
    await response
    assert.strictEqual(stopped.mock.calls.length, 1)
    assert.lengthOf(asked, 1)
  })

  it("logs the kind of failure and none of the notes", async () => {
    const logged: Array<string> = []
    for (const method of ["log", "warn", "error", "info", "debug"] as const)
      vi.spyOn(console, method).mockImplementation((...parts) => void logged.push(parts.join(" ")))
    const { post } = server(() => message("not what we asked for: Ran the range"))
    await post(oneNote)
    vi.restoreAllMocks()
    assert.include(logged.join("\n"), "Writing bullets failed: failed")
    assert.notInclude(logged.join("\n"), "range")
  })

  it("lets only our apps read the answer", async () => {
    const { handler } = server(() => message({ comments: [comment] }))
    const ask = (origin: string) =>
      handler(
        new Request("http://server.test/bullets", {
          method: "OPTIONS",
          headers: { origin, "access-control-request-method": "POST" },
        }),
      )
    const allowed = async (origin: string) =>
      (await ask(origin)).headers.get("access-control-allow-origin")
    assert.strictEqual(await allowed("https://localhost"), "https://localhost")
    assert.notStrictEqual(await allowed("https://elsewhere.test"), "https://elsewhere.test")
  })
})
