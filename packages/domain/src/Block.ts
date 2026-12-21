import { Schema } from "effect"

// SOURCE: DA PAM 623-3 (12 Feb 2025), para 3-11 and the Part IV tables.
export const blocks = [
  {
    id: "character",
    name: "Character",
    hint: "Army Values, empathy, Warrior and Service Ethos, discipline, SHARP",
    meaning:
      "Who the NCO is: loyalty, duty, respect, selfless service, honor, integrity, personal courage, empathy for others, self-discipline, support for SHARP and equal opportunity, volunteering.",
  },
  {
    id: "presence",
    name: "Presence",
    hint: "Military and professional bearing, fitness, confidence, resilience",
    meaning:
      "The impression the NCO makes: bearing, the NCO's own fitness, calm and confidence under pressure, bouncing back.",
  },
  {
    id: "intellect",
    name: "Intellect",
    hint: "Mental agility, sound judgment, innovation, interpersonal tact, expertise",
    meaning:
      "How the NCO thinks: solving problems, sound judgment, adapting to change, new ideas and better ways to do things, tact, technical or tactical expertise.",
  },
  {
    id: "leads",
    name: "Leads",
    hint: "Leads others, builds trust, extends influence, leads by example, communicates",
    meaning:
      "Directing and motivating people toward a goal, influencing people outside the chain of command, building trust, leading by example, communicating clearly.",
  },
  {
    id: "develops",
    name: "Develops",
    hint: "Positive environment, self-improvement, developing others, stewardship",
    meaning:
      "Making people and the unit better over time: teaching, coaching, counseling, mentoring, team building, a healthy work environment, the NCO's own schooling and education.",
  },
  {
    id: "achieves",
    name: "Achieves",
    hint: "Gets results",
    meaning:
      "Getting the mission done on time and to standard: measurable results, inspections, inventories, readiness, priorities.",
  },
] as const

export const BlockId = Schema.Literals([
  "character",
  "presence",
  "intellect",
  "leads",
  "develops",
  "achieves",
])
export type BlockId = typeof BlockId.Type

export const blockName: Record<BlockId, string> = {
  character: "Character",
  presence: "Presence",
  intellect: "Intellect",
  leads: "Leads",
  develops: "Develops",
  achieves: "Achieves",
}
