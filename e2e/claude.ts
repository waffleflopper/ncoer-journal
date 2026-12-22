import { createServer, type Server } from "node:http"
import { Schema } from "effect"
import { instructions, Reply } from "../apps/server/src/prompt.ts"

const Notes = Schema.Array(
  Schema.Struct({
    note: Schema.Int,
    what: Schema.String,
    impact: Schema.String,
    rework: Schema.optionalKey(Schema.Struct({ current: Schema.String, change: Schema.String })),
  }),
)
const Sent = Schema.fromJsonString(
  Schema.Struct({
    system: Schema.Literal(instructions("9-2")),
    messages: Schema.Tuple([Schema.Struct({ content: Schema.fromJsonString(Notes) })]),
  }),
)
const readSent = Schema.decodeUnknownSync(Sent)

const replyTo = (notes: typeof Notes.Type): typeof Reply.Type => ({
  comments: notes.map(({ note, what, rework }) => ({
    note,
    text: rework === undefined ? `o ${what.toLowerCase()}; written by Claude` : "o shorter",
    block: "leads",
    also_fits: "develops",
    why: "You were in charge of people.",
    missing: "How many Soldiers were there?",
  })),
})

export class FakeClaude {
  static readonly address = "http://127.0.0.1:46788"
  answering = true
  asked = 0
  #server: Server | undefined

  async start() {
    const server = createServer(async (request, response) => {
      this.asked++
      if (!this.answering) return
      const parts: Array<Buffer> = []
      for await (const part of request) parts.push(part)
      const { messages } = readSent(Buffer.concat(parts).toString())
      const reply = await Response.json(replyTo(messages[0].content)).text()
      response.setHeader("content-type", "application/json")
      response.end(
        await Response.json({
          id: "msg_1",
          type: "message",
          role: "assistant",
          model: "claude-opus-5-5",
          content: [{ type: "text", text: reply }],
          stop_reason: "end_turn",
          stop_sequence: null,
          usage: { input_tokens: 1, output_tokens: 1 },
        }).text(),
      )
    })
    this.#server = server
    await new Promise<void>((resolve) => server.listen(46788, "127.0.0.1", resolve))
  }

  stop() {
    this.#server?.closeAllConnections()
    this.#server?.close()
  }
}
