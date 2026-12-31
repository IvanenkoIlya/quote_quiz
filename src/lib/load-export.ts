import type { Person, QuizExport, Quote } from '../types/quiz-export'

export const SUPPORTED_SCHEMA_VERSION = 1

/** A problem with the file itself. The message is written to be shown to the host. */
export class ExportError extends Error {
  override name = 'ExportError'
}

type JsonObject = Record<string, unknown>

function describe(value: unknown): string {
  if (value === undefined) return 'missing'
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'a list'
  return typeof value === 'object' ? 'an object' : `a ${typeof value}`
}

function fail(path: string, expected: string, value: unknown): never {
  throw new ExportError(`"${path}" should be ${expected}, but it is ${describe(value)}.`)
}

function asObject(value: unknown, path: string): JsonObject {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    fail(path, 'an object', value)
  }
  return value as JsonObject
}

function asString(value: unknown, path: string): string {
  return typeof value === 'string' ? value : fail(path, 'text', value)
}

function asStringOrNull(value: unknown, path: string): string | null {
  return value === null || typeof value === 'string' ? value : fail(path, 'text or null', value)
}

function asCount(value: unknown, path: string): number {
  if (typeof value !== 'number') fail(path, 'a number', value)
  if (!Number.isInteger(value) || value < 0) {
    throw new ExportError(`"${path}" should be a whole number of 0 or more, but it is ${value}.`)
  }
  return value
}

function asArray(value: unknown, path: string): unknown[] {
  return Array.isArray(value) ? value : fail(path, 'a list', value)
}

function parsePerson(value: unknown, path: string): Person {
  const raw = asObject(value, path)
  return {
    id: asString(raw.id, `${path}.id`),
    name: asString(raw.name, `${path}.name`),
    aliases: asArray(raw.aliases, `${path}.aliases`).map((alias, i) =>
      asString(alias, `${path}.aliases[${i}]`),
    ),
    avatar_url: asStringOrNull(raw.avatar_url, `${path}.avatar_url`),
    quote_count: asCount(raw.quote_count, `${path}.quote_count`),
    quotes_added: asCount(raw.quotes_added, `${path}.quotes_added`),
  }
}

function parseQuote(value: unknown, path: string): Quote {
  const raw = asObject(value, path)
  return {
    id: asString(raw.id, `${path}.id`),
    person_id: asString(raw.person_id, `${path}.person_id`),
    quote: asString(raw.quote, `${path}.quote`),
    timestamp: asString(raw.timestamp, `${path}.timestamp`),
    quoted_by_id: asStringOrNull(raw.quoted_by_id, `${path}.quoted_by_id`),
  }
}

function collectIds(items: { id: string }[], path: string): Set<string> {
  const ids = new Set<string>()
  for (const { id } of items) {
    if (ids.has(id)) throw new ExportError(`"${path}" has more than one entry with id "${id}".`)
    ids.add(id)
  }
  return ids
}

function checkVersion(version: unknown): void {
  if (version === SUPPORTED_SCHEMA_VERSION) return
  if (version === undefined) {
    throw new ExportError(
      'This doesn\'t look like a quote export: it has no "schema_version". ' +
        'Export one with /quote file format:quiz_json.',
    )
  }
  throw new ExportError(
    `This file uses export version ${JSON.stringify(version)}, ` +
      `but this app only supports version ${SUPPORTED_SCHEMA_VERSION}.`,
  )
}

/** Parses and validates the text of an export file. Throws `ExportError` if it can't be used. */
export function parseExport(text: string): QuizExport {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new ExportError("This file isn't valid JSON. It may be the wrong file or cut short.")
  }
  if (typeof json !== 'object' || json === null || Array.isArray(json)) {
    throw new ExportError("This doesn't look like a quote export.")
  }

  const raw = json as JsonObject
  // Checked first: other versions may have different fields, so other errors would mislead.
  checkVersion(raw.schema_version)

  const people = asArray(raw.people, 'people').map((p, i) => parsePerson(p, `people[${i}]`))
  const quotes = asArray(raw.quotes, 'quotes').map((q, i) => parseQuote(q, `quotes[${i}]`))

  const personIds = collectIds(people, 'people')
  collectIds(quotes, 'quotes')
  for (const quote of quotes) {
    for (const field of ['person_id', 'quoted_by_id'] as const) {
      const id = quote[field]
      if (id !== null && !personIds.has(id)) {
        throw new ExportError(
          `Quote "${quote.id}" has ${field} "${id}", but nobody in the file has that id.`,
        )
      }
    }
  }

  return {
    schema_version: SUPPORTED_SCHEMA_VERSION,
    server_id: asString(raw.server_id, 'server_id'),
    server_name: asString(raw.server_name, 'server_name'),
    timeframe: asString(raw.timeframe, 'timeframe'),
    exported_at: asString(raw.exported_at, 'exported_at'),
    quote_count: asCount(raw.quote_count, 'quote_count'),
    people,
    quotes,
  }
}

export function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new ExportError("The browser couldn't read this file."))
    reader.readAsText(file)
  })
}

/** Reads a file the host picked. It stays in the browser. */
export async function loadExportFile(file: File): Promise<QuizExport> {
  return parseExport(await readText(file))
}

/** Loads the fake sample file that ships with the app. */
export async function loadSampleExport(): Promise<QuizExport> {
  const response = await fetch(`${import.meta.env.BASE_URL}sample-quotes.json`)
  if (!response.ok) throw new ExportError(`Couldn't load the sample (HTTP ${response.status}).`)
  return parseExport(await response.text())
}
