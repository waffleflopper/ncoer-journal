import { Effect, Order, Schema } from "effect"
import { Checked, Suggestion } from "./Bullet.ts"
import { Day } from "./Day.ts"

export const AccomplishmentId = Schema.String.pipe(Schema.brand("AccomplishmentId"))
export type AccomplishmentId = typeof AccomplishmentId.Type

export const AccomplishmentNotes = Schema.Struct({
  what: Schema.String,
  impact: Schema.String,
  date: Day,
})
export type AccomplishmentNotes = typeof AccomplishmentNotes.Type

export const Accomplishment = Schema.Struct({
  id: AccomplishmentId,
  ...AccomplishmentNotes.fields,
  suggestion: Schema.NullOr(Suggestion).pipe(Schema.withDecodingDefaultKey(Effect.succeed(null))),
  checked: Schema.NullOr(Checked).pipe(Schema.withDecodingDefaultKey(Effect.succeed(null))),
  starred: Schema.Boolean.pipe(Schema.withDecodingDefaultKey(Effect.succeed(false))),
})
export type Accomplishment = typeof Accomplishment.Type

export const logged = (id: AccomplishmentId, notes: AccomplishmentNotes): Accomplishment => ({
  id,
  ...notes,
  suggestion: null,
  checked: null,
  starred: false,
})

// WHY: Ids start with the time they were made, so within a day the last one logged comes first.
const newest = Order.flip(
  Order.combine(
    Order.mapInput(Order.String, (row: Accomplishment) => row.date),
    Order.mapInput(Order.String, (row: Accomplishment) => row.id),
  ),
)

export const newestFirst = (rows: Iterable<Accomplishment>): ReadonlyArray<Accomplishment> =>
  [...rows].sort(newest)

export interface Month {
  readonly month: string
  readonly entries: ReadonlyArray<Accomplishment>
}

export const byMonth = (rows: ReadonlyArray<Accomplishment>): ReadonlyArray<Month> => {
  const months = new Map<string, Array<Accomplishment>>()
  for (const row of rows) {
    const month = row.date.slice(0, 7)
    const entries = months.get(month)
    if (entries === undefined) months.set(month, [row])
    else entries.push(row)
  }
  return Array.from(months, ([month, entries]) => ({ month, entries }))
}

export const recentMonths = (
  months: ReadonlyArray<Month>,
  atLeast: number,
): ReadonlyArray<Month> => {
  let shown = 0
  return months.filter(({ entries }) => {
    const wanted = shown < atLeast
    shown += entries.length
    return wanted
  })
}

export const changedNotes = (
  before: AccomplishmentNotes,
  after: AccomplishmentNotes,
): Partial<AccomplishmentNotes> => ({
  ...(before.what === after.what ? {} : { what: after.what }),
  ...(before.impact === after.impact ? {} : { impact: after.impact }),
  ...(before.date === after.date ? {} : { date: after.date }),
})
