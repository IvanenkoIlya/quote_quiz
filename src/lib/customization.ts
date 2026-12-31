import type { Person, QuizExport } from '../types/quiz-export'
import { ExportError, readText } from './load-export'
import { createRecap, getSlideId, type SlideId, type SlideText, type SlideTexts } from './recap'

/** A file written by the host, with their own colors and titles. Anything can be left out. */
export interface Customization {
  /** By name or alias, as written in the file. */
  colors: Record<string, string>
  slides: SlideTexts
  /** What was skipped, in messages for the host. The rest can still be used. */
  problems: string[]
}

/** What can be changed, and whether it has a subtitle. */
const SLIDES: Record<SlideId | 'times', { subtitle: boolean }> = {
  intro: { subtitle: true },
  totals: { subtitle: true },
  month: { subtitle: true },
  year: { subtitle: true },
  day: { subtitle: true },
  weekday: { subtitle: true },
  hour: { subtitle: true },
  streaks: { subtitle: true },
  words: { subtitle: true },
  lengths: { subtitle: true },
  pairs: { subtitle: true },
  self: { subtitle: true },
  added: { subtitle: true },
  quoted: { subtitle: true },
  // The heading above all of the stats about time.
  times: { subtitle: false },
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Empty values are for filling in later, so they're the same as leaving something out. */
function isBlank(value: unknown) {
  return value === null || (typeof value === 'string' && !value.trim())
}

/** Always as #rrggbb in lowercase, so that the same color is always the same text. */
function parseColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const color = value.trim().toLowerCase()
  if (/^#[0-9a-f]{6}$/.test(color)) return color
  if (/^#[0-9a-f]{3}$/.test(color)) return color.replace(/[0-9a-f]/g, '$&$&')
  return undefined
}

function isSlide(id: string): id is SlideId | 'times' {
  return Object.hasOwn(SLIDES, id)
}

function parseText(id: SlideId | 'times', value: Record<string, unknown>, problems: string[]) {
  const text: SlideText = {}
  for (const [field, content] of Object.entries(value)) {
    if (field !== 'title' && field !== 'subtitle') {
      problems.push(`“${id}” can only have a “title” and a “subtitle”, not “${field}”.`)
    } else if (isBlank(content)) {
      continue
    } else if (typeof content !== 'string') {
      problems.push(`The ${field} of “${id}” should be text in quotation marks.`)
    } else if (field === 'subtitle' && !SLIDES[id].subtitle) {
      problems.push(`“${id}” only has a title, so its subtitle won’t be shown.`)
    } else {
      text[field] = content.trim()
    }
  }
  return text
}

/** Skips whatever it can't use. Throws `ExportError` if that's the whole file. */
export function parseCustomization(text: string): Customization {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch (error) {
    // It's written by hand, so it helps to know where the mistake is.
    throw new ExportError(`This file isn’t valid JSON. ${(error as Error).message}`)
  }
  if (!isObject(json)) throw new ExportError('This doesn’t look like a customization file.')
  if ('schema_version' in json) {
    throw new ExportError('This is a quotes file, not a customization file.')
  }
  if (!('colors' in json) && !('slides' in json)) {
    throw new ExportError(
      'This doesn’t look like a customization file: it has no “colors” or “slides”.',
    )
  }

  const problems: string[] = []
  const colors: [string, string][] = []
  const slides: SlideTexts = {}

  for (const key of Object.keys(json)) {
    if (key !== 'colors' && key !== 'slides') {
      problems.push(`“${key}” isn’t something that can be customized.`)
    }
  }

  if (isObject(json.colors)) {
    for (const [name, value] of Object.entries(json.colors)) {
      if (isBlank(value)) continue
      const color = parseColor(value)
      if (color) colors.push([name, color])
      else problems.push(`The color of “${name}” should look like “#38bdf8”.`)
    }
  } else if (json.colors !== undefined) {
    problems.push('“colors” should be a list of names and colors between { and }.')
  }

  if (isObject(json.slides)) {
    for (const [id, value] of Object.entries(json.slides)) {
      if (!isSlide(id)) {
        problems.push(`There’s no slide called “${id}”.`)
      } else if (isObject(value)) {
        const text = parseText(id, value, problems)
        if (Object.keys(text).length) slides[id] = text
      } else if (!isBlank(value)) {
        problems.push(`“${id}” should have its title and subtitle between { and }.`)
      }
    }
  } else if (json.slides !== undefined) {
    problems.push('“slides” should be a list of slides between { and }.')
  }

  return { colors: Object.fromEntries(colors), slides, problems }
}

function normalize(name: string) {
  return name.trim().toLowerCase()
}

/** Names go before aliases, because someone's alias can be someone else's name. */
function findPeople(people: readonly Person[], name: string) {
  const wanted = normalize(name)
  const named = people.filter((person) => normalize(person.name) === wanted)
  if (named.length) return named
  return people.filter(({ aliases }) => aliases.some((alias) => normalize(alias) === wanted))
}

/** Finds out whose colors they are, and what in the customization doesn't fit the quotes. */
export function matchCustomization({ colors, slides }: Customization, quizExport: QuizExport) {
  const problems: string[] = []
  const personColors = new Map<string, string>()
  for (const [name, color] of Object.entries(colors)) {
    const found = findPeople(quizExport.people, name)
    const [person] = found
    if (!person) {
      problems.push(`Nobody in the quotes file is called “${name}”.`)
    } else if (found.length > 1) {
      problems.push(`“${name}” could be more than one person, so the color isn’t used.`)
    } else if (personColors.has(person.id)) {
      problems.push(`${person.name} has more than one color. The one for “${name}” isn’t used.`)
    } else {
      personColors.set(person.id, color)
    }
  }

  const recap = createRecap(quizExport)
  const shown = new Set<string>(recap.map(getSlideId))
  if (recap.some((slide) => slide.kind === 'stat')) shown.add('times')
  for (const id of Object.keys(slides)) {
    if (!shown.has(id)) {
      problems.push(`The recap of these quotes has no “${id}” slide, so its text isn’t used.`)
    }
  }
  return { personColors, problems }
}

/** Reads a file the host picked. It stays in the browser. */
export async function loadCustomizationFile(file: File): Promise<Customization> {
  return parseCustomization(await readText(file))
}

/** Loads the example that goes with the sample quotes. */
export async function loadSampleCustomization(): Promise<Customization> {
  const response = await fetch(`${import.meta.env.BASE_URL}sample-customization.json`)
  if (!response.ok) throw new ExportError(`Couldn’t load the sample (HTTP ${response.status}).`)
  return parseCustomization(await response.text())
}
