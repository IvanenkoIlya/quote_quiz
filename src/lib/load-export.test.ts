import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ExportError, parseExport } from './load-export'

function validExport() {
  return {
    schema_version: 1,
    server_id: '100000000000000001',
    server_name: 'Sample Server',
    timeframe: '2026',
    exported_at: '2026-12-25T18:00:00',
    quote_count: 2,
    people: [
      {
        id: '1',
        name: 'Alex',
        aliases: ['Al'],
        avatar_url: 'https://example.com/a.png',
        quote_count: 2,
        quotes_added: 1,
      },
      { id: '2', name: 'Dana', aliases: [], avatar_url: null, quote_count: 0, quotes_added: 0 },
    ],
    quotes: [
      {
        id: '1',
        person_id: '1',
        quote: 'Hello',
        timestamp: '2026-01-09T00:00:00',
        quoted_by_id: '1',
      },
      {
        id: '2',
        person_id: '1',
        quote: 'Bye',
        timestamp: '2026-03-14T21:05:12.418233',
        quoted_by_id: null,
      },
    ],
  }
}

/** Parses a valid export after `change` has broken it. */
function parseWith(change: (data: any) => void) {
  const data = validExport()
  change(data)
  return () => parseExport(JSON.stringify(data))
}

describe('parseExport', () => {
  it('accepts a valid export, including self-quotes and null fields', () => {
    expect(parseExport(JSON.stringify(validExport()))).toEqual(validExport())
  })

  it('ignores unknown extra fields', () => {
    expect(parseWith((d) => (d.extra = true))()).toEqual(validExport())
  })

  it('rejects text that is not JSON', () => {
    expect(() => parseExport('{"schema_version": 1')).toThrow(ExportError)
    expect(() => parseExport('')).toThrow("isn't valid JSON")
  })

  it.each(['null', '[]', '42'])('rejects JSON that is not an object: %s', (text) => {
    expect(() => parseExport(text)).toThrow("doesn't look like a quote export")
  })

  it('rejects a missing schema_version', () => {
    expect(parseWith((d) => delete d.schema_version)).toThrow('no "schema_version"')
  })

  it.each([2, 0, '1', null])('rejects unsupported schema_version %j', (version) => {
    expect(parseWith((d) => (d.schema_version = version))).toThrow('only supports version 1')
  })

  it('reports the version before any other problem', () => {
    expect(() => parseExport('{"schema_version": 2}')).toThrow('export version 2')
  })

  it.each([
    'server_id',
    'server_name',
    'timeframe',
    'exported_at',
    'quote_count',
    'people',
    'quotes',
  ])('requires top-level %s', (field) => {
    expect(parseWith((d) => delete d[field])).toThrow(`"${field}" should be`)
  })

  it.each(['id', 'name', 'aliases', 'avatar_url', 'quote_count', 'quotes_added'])(
    'requires person %s',
    (field) => {
      expect(parseWith((d) => delete d.people[1][field])).toThrow(`"people[1].${field}" should be`)
    },
  )

  it.each(['id', 'person_id', 'quote', 'timestamp', 'quoted_by_id'])(
    'requires quote %s',
    (field) => {
      expect(parseWith((d) => delete d.quotes[1][field])).toThrow(`"quotes[1].${field}" should be`)
    },
  )

  it('rejects fields of the wrong type', () => {
    expect(parseWith((d) => (d.server_id = 100))).toThrow(
      '"server_id" should be text, but it is a number',
    )
    expect(parseWith((d) => (d.people[0].aliases = [1]))).toThrow('"people[0].aliases[0]"')
    expect(parseWith((d) => (d.quotes[0] = null))).toThrow('"quotes[0]" should be an object')
  })

  it.each([-1, 1.5])('rejects %d as a count', (count) => {
    expect(parseWith((d) => (d.people[0].quote_count = count))).toThrow('whole number')
  })

  it.each(['person_id', 'quoted_by_id'])('rejects a %s that matches nobody', (field) => {
    expect(parseWith((d) => (d.quotes[1][field] = '99'))).toThrow(
      `Quote "2" has ${field} "99", but nobody in the file has that id`,
    )
  })

  it('rejects duplicate ids', () => {
    expect(parseWith((d) => (d.people[1].id = '1'))).toThrow('"people" has more than one entry')
    expect(parseWith((d) => (d.quotes[1].id = '1'))).toThrow('"quotes" has more than one entry')
  })
})

describe('sample-quotes.json', () => {
  const sample = parseExport(
    readFileSync(new URL('../../public/sample-quotes.json', import.meta.url), 'utf8'),
  )

  it('has counts that match its quotes', () => {
    expect(sample.quote_count).toBe(sample.quotes.length)
    for (const person of sample.people) {
      expect(person.quote_count).toBe(sample.quotes.filter((q) => q.person_id === person.id).length)
      expect(person.quotes_added).toBe(
        sample.quotes.filter((q) => q.quoted_by_id === person.id).length,
      )
    }
  })

  it('has enough quoted people for four answer options', () => {
    expect(sample.people.filter((p) => p.quote_count > 0).length).toBeGreaterThanOrEqual(4)
  })
})
