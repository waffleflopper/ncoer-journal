import { Accomplishment } from "@ncoer/domain/Accomplishment"
import { EventGroup, EventLog, EventRow } from "effect/eventlog"

// LIMIT: the tag and field names are saved on devices and the server forever. A field may be
// added with a decoding default or removed, but never renamed or given a new type.
export const AccomplishmentRow = EventRow.make("Accomplishment", {
  key: "id",
  schema: Accomplishment,
})

export const JournalEvents = EventGroup.empty.add(AccomplishmentRow)

export const JournalSchema = EventLog.schema(JournalEvents)
