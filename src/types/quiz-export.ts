/** Types for the bot's `/quote file format:quiz_json` export, schema version 1. */

export interface Person {
  /** Numbered from "1" within the file. Not stable across exports. */
  id: string
  name: string
  aliases: string[]
  /** `null` if they aren't in the server. A non-null URL can still fail to load. */
  avatar_url: string | null
  /** Quotes said by this person in the file. 0 means they only added quotes. */
  quote_count: number
  /** Quotes in the file that this person added, including quotes of themselves. */
  quotes_added: number
}

export interface Quote {
  id: string
  /** Who said it. */
  person_id: string
  quote: string
  /** ISO 8601, local time, no timezone. Bulk-imported quotes share a placeholder. */
  timestamp: string
  /** Who added it. `null` if unknown. Only show this on the reveal. */
  quoted_by_id: string | null
}

export interface QuizExport {
  schema_version: 1
  /** A string because Discord IDs are too big for a JS number. */
  server_id: string
  server_name: string
  /** A year like "2026", or "all time". */
  timeframe: string
  /** ISO 8601, local time, no timezone. */
  exported_at: string
  quote_count: number
  /** Everyone quoted in the file, then everyone who only added quotes. */
  people: Person[]
  /** Grouped by person, so shuffle before use. */
  quotes: Quote[]
}
