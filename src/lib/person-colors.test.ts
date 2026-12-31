import { describe, expect, it } from 'vitest'
import { BASIC_COLORS, EXTRA_COLORS, pickPersonColors } from './person-colors'

function people(names: string[], firstId = 1) {
  return names.map((name, i) => ({
    id: `${firstId + i}`,
    name,
    aliases: [],
    avatar_url: null,
    quote_count: 1,
    quotes_added: 0,
  }))
}

const names = Array.from({ length: 30 }, (_, i) => `Person ${i}`)

describe('pickPersonColors', () => {
  it('gives the same color for the same name, whatever the id or order', () => {
    const [one, other] = [
      pickPersonColors(people(['Alex', 'Bea', 'Cam', 'Dana'])),
      pickPersonColors(people(['Dana', ' cam', 'BEA', 'Alex'], 50)),
    ]
    expect([...'1234'].map((id) => one.get(id))).toEqual(
      ['53', '52', '51', '50'].map((id) => other.get(id)),
    )
  })

  it('keeps the color of most people when someone joins', () => {
    const before = pickPersonColors(people(names.slice(0, 8)))
    const after = pickPersonColors(people(names.slice(0, 9)))
    const same = [...before].filter(([id, color]) => after.get(id) === color)
    expect(same.length).toBeGreaterThanOrEqual(6)
  })

  it('gives everyone their own color for as long as possible, basic ones first', () => {
    const basic = pickPersonColors(people(names.slice(0, BASIC_COLORS.length)))
    expect(new Set(basic.values())).toEqual(new Set(BASIC_COLORS))
    const all = [...BASIC_COLORS, ...EXTRA_COLORS]
    expect(new Set(pickPersonColors(people(names.slice(0, all.length))).values()).size).toBe(
      all.length,
    )
    expect(pickPersonColors(people(names)).size).toBe(names.length)
  })

  it('lets others choose last, so that nobody else changes color', () => {
    const own = pickPersonColors(people(names.slice(0, 8)))
    const everyone = people(names.slice(0, 12))
    const all = pickPersonColors(everyone.slice(0, 8), everyone)
    for (const [id, color] of own) expect(all.get(id)).toBe(color)
    expect(new Set(all.values()).size).toBe(12)
  })

  it('spreads names over all the colors', () => {
    const wishes = Array.from({ length: 200 }, (_, i) => {
      return pickPersonColors(people([`Someone ${i}`])).get('1')
    })
    expect(new Set(wishes).size).toBe(BASIC_COLORS.length)
  })
})
