<script setup lang="ts">
import { computed, onActivated, onDeactivated, ref, shallowRef, watch } from 'vue'
import { layOutGraph, type Point } from '../lib/graph-layout'
import { sortPeople } from '../lib/quiz'
import { plural, type RankingEntry } from '../lib/recap'
import type { Person } from '../types/quiz-export'
import PersonAvatar from './PersonAvatar.vue'
import PersonPill from './PersonPill.vue'

/**
 * Pairs: everyone floats around, with a line to whoever they quoted. They pop in one by one when it
 * appears. Needs a `<KeepAlive>`.
 */
const props = defineProps<{ entries: RankingEntry[]; selected: RankingEntry }>()
const emit = defineEmits<{ select: [entry: RankingEntry] }>()

/** In rem, like everything else here. */
const WIDTH = 46
const HEIGHT = 24.9
/** Keeps the names and the floating inside the box, and off the color scale. */
const MARGIN = { x: 3.5, top: 2, bottom: 4 }
const ARROW = 0.7
/** From the picture of a selected person to the outside of the ring around it. */
const RING = 0.35
/** Between the two lines of people who quoted each other. */
const GAP = 0.8
/** How far people float from their place. */
const FLOAT = 0.35
/** In seconds, for moving to a new place after hiding someone. */
const GLIDE_TIME = 0.6
const MAX_ZOOM = 4
/** In pixels. Anything less is a click instead of a drag. */
const DRAG_DISTANCE = 4

interface Line {
  key: string
  /** Indexes in `people`. */
  from: number
  to: number
  label: string
  entry: RankingEntry
}

interface Layout {
  /** By index in `people`. Whoever isn't shown keeps their last place. */
  places: Point[]
  radius: number
  /** How far each line is from the middle, by index in `lines`. */
  shifts: number[]
}

const people = computed<Person[]>(() => [
  ...new Map(
    props.entries.flatMap((e) => [e.person, e.quoted!]).map((person) => [person.id, person]),
  ).values(),
])

const sortedPeople = computed(() => sortPeople(people.value))

/** All of them, also the ones that aren't shown, so that those can fade out. */
const lines = computed<Line[]>(() => {
  const indexOf = new Map(people.value.map((person, i) => [person.id, i]))
  return (
    props.entries
      .map((entry): Line => ({
        key: JSON.stringify([entry.person.id, entry.quoted!.id]),
        from: indexOf.get(entry.person.id)!,
        to: indexOf.get(entry.quoted!.id)!,
        label: `${entry.headline} ${plural(entry.count, 'time')}`,
        entry,
      }))
      // The brightest lines go on top.
      .sort((a, b) => a.entry.count - b.entry.count)
  )
})

/** When each person pops in, in seconds. Whoever is connected to the most others goes first. */
const delays = computed(() => {
  const connections = people.value.map((_, i) => {
    const own = lines.value.filter(({ from, to }) => from === i || to === i)
    return {
      person: i,
      others: new Set(own.flatMap(({ from, to }) => [from, to])).size,
      quotes: own.reduce((sum, { entry }) => sum + entry.count, 0),
    }
  })
  connections.sort((a, b) => b.others - a.others || b.quotes - a.quotes)
  const step = Math.min(0.08, 0.6 / connections.length)
  const result: number[] = []
  connections.forEach(({ person }, place) => (result[person] = place * step))
  return result
})

/** A line needs both of its people to be there. */
function getLineDelay({ from, to }: Line) {
  return `${Math.max(delays.value[from]!, delays.value[to]!) + 0.15}s`
}

/** The ids of the people who were left out. */
const hiddenIds = ref<string[]>([])
const available = computed(() =>
  lines.value.filter(
    ({ entry }) =>
      !hiddenIds.value.includes(entry.person.id) && !hiddenIds.value.includes(entry.quoted!.id),
  ),
)
/** The most quotes that any line still has, so that the minimum never hides all of them. */
const highest = computed(() => Math.max(1, ...available.value.map(({ entry }) => entry.count)))
const chosenMinimum = ref(1)
const minimum = computed(() => Math.min(chosenMinimum.value, highest.value))

const shownLines = computed(
  () => new Set(available.value.filter(({ entry }) => entry.count >= minimum.value)),
)
/** Indexes of everyone with a line. */
const shownPeople = computed(() =>
  [...new Set([...shownLines.value].flatMap(({ from, to }) => [from, to]))].sort((a, b) => a - b),
)

/** The fewest quotes of any line that's shown. This and `highest` are the ends of the color scale. */
const lowest = computed(() =>
  Math.min(highest.value, ...[...shownLines.value].map(({ entry }) => entry.count)),
)

/** Matches the gradient of the color scale. */
function getColor(count: number) {
  const range = highest.value - lowest.value
  // In the middle of the scale if every line has the same number.
  const part = range ? Math.min(1, Math.max(0, (count - lowest.value) / range)) : 0.5
  return part < 0.5
    ? `color-mix(in oklab, var(--middle) ${part * 200}%, var(--low))`
    : `color-mix(in oklab, var(--high) ${part * 200 - 100}%, var(--middle))`
}

/** Gives everyone who's shown a place, starting from the places in `start`. */
function layOut(start?: Layout): Layout {
  const shown = shownPeople.value
  const linesShown = [...shownLines.value]
  const radius = shown.length > 12 ? 1.25 : 1.5
  const points = layOutGraph(
    shown.length,
    linesShown.map(({ from, to }) => ({ from: shown.indexOf(from), to: shown.indexOf(to) })),
    WIDTH - 2 * MARGIN.x,
    HEIGHT - MARGIN.top - MARGIN.bottom,
    2 * radius + 1.6,
    start && shown.map((i) => start.places[i]!),
  )
  // Whoever goes away fades out where they are.
  const places = start ? [...layout.value.places] : []
  shown.forEach((person, i) => (places[person] = points[i]!))
  const shifts = lines.value.map((line, i) => {
    if (!shownLines.value.has(line)) return start ? layout.value.shifts[i]! : 0
    // Makes room for the line of the other person, if they quoted each other.
    return linesShown.some(({ from, to }) => from === line.to && to === line.from) ? GAP / 2 : 0
  })
  return { places, radius, shifts }
}

/** With everyone. Other layouts start from this one, so that people stay in the same area. */
const fullLayout = layOut()
const layout = shallowRef(fullLayout)
let glide: { from: Layout; to: Layout; time: number; fromView?: View } | undefined

const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches

watch(shownLines, () => {
  const isFull = shownLines.value.size === lines.value.length
  const to = isFull ? fullLayout : layOut(fullLayout)
  if (isStill) {
    layout.value = to
    view.value = getCenteredView()
  } else {
    glide = { from: layout.value, to, time: 0, fromView: view.value }
  }
})

function moveGlide(passed: number) {
  if (!glide) return
  const { from, to, fromView } = glide
  glide.time += passed
  const part = Math.min(1, glide.time / GLIDE_TIME)
  // Starts and ends slowly.
  const eased = part * part * (3 - 2 * part)
  const mix = (a: number, b: number) => a + (b - a) * eased
  layout.value = {
    places: to.places.map(({ x, y }, i) => ({
      x: mix(from.places[i]!.x, x),
      y: mix(from.places[i]!.y, y),
    })),
    radius: mix(from.radius, to.radius),
    shifts: to.shifts.map((shift, i) => mix(from.shifts[i]!, shift)),
  }
  if (fromView) {
    const { zoom, x, y } = getCenteredView()
    view.value = { zoom, x: mix(fromView.x, x), y: mix(fromView.y, y) }
  }
  if (part === 1) glide = undefined
}

interface View {
  zoom: number
  x: number
  y: number
}

/** Everyone moves apart when zooming in, but the pictures and names stay the same size. */
const view = ref<View>({ zoom: 1, x: 0, y: 0 })

/** As far zoomed in as now, but with the middle of the graph in the middle. */
function getCenteredView(): View {
  const { zoom } = view.value
  return { zoom, x: (WIDTH * (1 - zoom)) / 2, y: (HEIGHT * (1 - zoom)) / 2 }
}

function setView(zoom: number, x: number, y: number) {
  // The mouse wins from the animation.
  if (glide) glide.fromView = undefined
  const limit = (offset: number, size: number) => Math.min(0, Math.max(size * (1 - zoom), offset))
  view.value = { zoom, x: limit(x, WIDTH), y: limit(y, HEIGHT) }
}

/** Zooms in or out, while whatever is at `center` stays there. */
function zoomBy(factor: number, center: Point = { x: WIDTH / 2, y: HEIGHT / 2 }) {
  const { zoom, x, y } = view.value
  const newZoom = Math.min(MAX_ZOOM, Math.max(1, zoom * factor))
  const change = newZoom / zoom
  setView(newZoom, center.x - (center.x - x) * change, center.y - (center.y - y) * change)
}

const graph = ref<HTMLElement>()

/** Where the mouse is, in rem. */
function getMouse(event: MouseEvent): Point {
  const { left, top, width } = graph.value!.getBoundingClientRect()
  const scale = WIDTH / width
  return { x: (event.clientX - left) * scale, y: (event.clientY - top) * scale }
}

function onWheel(event: WheelEvent) {
  // The lines move away from the mouse.
  pointed.value = undefined
  const amount = Math.min(100, Math.max(-100, event.deltaY))
  zoomBy(Math.exp(-amount * 0.002), getMouse(event))
}

let drag: { start: MouseEvent; mouse: Point; x: number; y: number } | undefined
const isDragging = ref(false)

function startDrag(event: PointerEvent) {
  if (event.button !== 0 || view.value.zoom === 1) return
  drag = { start: event, mouse: getMouse(event), x: view.value.x, y: view.value.y }
}

function moveDrag(event: PointerEvent) {
  if (!drag) return
  if (!event.buttons) return endDrag()
  const { start, mouse, x, y } = drag
  if (!isDragging.value) {
    const distance = Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY)
    if (distance < DRAG_DISTANCE) return
    isDragging.value = true
    pointed.value = undefined
    // Not any earlier, because then clicks wouldn't reach the lines.
    graph.value!.setPointerCapture(event.pointerId)
  }
  const now = getMouse(event)
  setView(view.value.zoom, x + now.x - mouse.x, y + now.y - mouse.y)
}

function endDrag() {
  drag = undefined
  // After the click that some browsers still send at the end of a drag.
  setTimeout(() => (isDragging.value = false))
}

function onClick(event: MouseEvent) {
  if (isDragging.value) event.stopPropagation()
}

/** How long everyone has been floating, in seconds. Not the same for all, because of `frozen`. */
const times = shallowRef(people.value.map(() => 0))
const points = computed(() =>
  layout.value.places.map(({ x, y }, i): Point => {
    const time = times.value[i]!
    return {
      // Everyone moves at their own speed, so that it doesn't look like one big wave.
      x:
        (x + MARGIN.x) * view.value.zoom +
        view.value.x +
        FLOAT * Math.sin(time * (0.5 + (i % 5) * 0.07) + i * 2),
      y:
        (y + MARGIN.top) * view.value.zoom +
        view.value.y +
        FLOAT * Math.cos(time * (0.6 + (i % 4) * 0.08) + i * 3),
    }
  }),
)

/** The line whose quotes are shown. It may be one that isn't in the graph right now. */
const selectedLine = computed(() => lines.value.find((line) => line.entry === props.selected))

function isSelected(person: number) {
  const line = selectedLine.value
  return !!line && shownLines.value.has(line) && [line.from, line.to].includes(person)
}

function draw(line: Line, shift: number) {
  const from = points.value[line.from]!
  const to = points.value[line.to]!
  const length = Math.max(0.01, Math.hypot(to.x - from.x, to.y - from.y))
  const direction = { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
  /** A point along the line, or beside it. As seen from the start, so the way back shifts the other way. */
  const at = (along: number, side = 0) => {
    const x = from.x + direction.x * along + direction.y * (shift + side)
    const y = from.y + direction.y * along - direction.x * (shift + side)
    return { x, y, text: `${x} ${y}` }
  }
  // Off-center lines reach the edge of a picture a little later.
  const getEdge = (person: number) => {
    const radius = layout.value.radius + (isSelected(person) ? RING : 0)
    return Math.sqrt(radius ** 2 - shift ** 2) + 0.12
  }
  const tip = length - getEdge(line.to)
  return {
    path: `M${at(getEdge(line.from)).text}L${at(tip - ARROW).text}`,
    arrow: `M${at(tip).text}L${at(tip - ARROW, ARROW * 0.45).text}L${at(tip - ARROW, -ARROW * 0.45).text}Z`,
  }
}

const drawn = computed(() =>
  lines.value.map((line, i) => ({ line, ...draw(line, layout.value.shifts[i]!) })),
)

const drawnSelected = computed(() => drawn.value.find(({ line }) => line === selectedLine.value))

/** The line under the mouse, and where the mouse got to it. */
const pointed = ref<{ key: string; mouse: Point }>()
const pointedLine = computed(() =>
  [...shownLines.value].find((line) => line.key === pointed.value?.key),
)
/** Dims everyone who has no line to them, and the lines of others. */
const pointedPerson = ref<number>()
const connected = computed(() => {
  const own = [...shownLines.value].filter((line) => !isDimmed(line))
  return new Set(own.flatMap(({ from, to }) => [from, to]))
})

/** Whoever stands still, so that what's under the mouse is easy to look at and to click. */
const frozen = computed(() => {
  if (pointedLine.value) return new Set([pointedLine.value.from, pointedLine.value.to])
  return pointedPerson.value === undefined ? new Set<number>() : connected.value
})

/**
 * Only when the mouse itself moves. Other lines keep floating, and may pass under it without
 * being pointed at.
 */
function pointAtLine(event: MouseEvent) {
  const key = (event.target as Element).closest<SVGElement>('.line')?.dataset.key
  if (key !== pointed.value?.key) pointed.value = key ? { key, mouse: getMouse(event) } : undefined
}

function selectPointedLine() {
  if (pointedLine.value) emit('select', pointedLine.value.entry)
}

function isDimmed({ from, to }: Line) {
  return pointedPerson.value !== undefined && ![from, to].includes(pointedPerson.value)
}

const isMenuOpen = ref(false)

function toggle(person: Person) {
  hiddenIds.value = hiddenIds.value.includes(person.id)
    ? hiddenIds.value.filter((id) => id !== person.id)
    : [...hiddenIds.value, person.id]
}

let frame = 0
let lastFrame: number | undefined

function animate(now: number) {
  // Limited, because the browser stops this while the tab is in the background.
  const passed = Math.min(0.1, (now - (lastFrame ?? now)) / 1000)
  lastFrame = now
  moveGlide(passed)
  times.value = times.value.map((time, i) => (frozen.value.has(i) ? time : time + passed))
  frame = requestAnimationFrame(animate)
}

onActivated(() => {
  if (!isStill) frame = requestAnimationFrame(animate)
})
onDeactivated(() => cancelAnimationFrame(frame))
</script>

<template>
  <div class="layout" :style="{ width: `${WIDTH}rem` }">
    <div
      ref="graph"
      class="graph"
      :class="{ zoomed: view.zoom > 1, dragging: isDragging }"
      :style="{ height: `${HEIGHT}rem` }"
      @wheel.prevent="onWheel"
      @pointerdown="startDrag"
      @pointermove="moveDrag"
      @pointerup="endDrag"
      @pointercancel="endDrag"
      @click.capture="onClick"
      @mousemove="pointAtLine"
      @mouseleave="pointed = undefined"
      @click="selectPointedLine"
      @dragstart.prevent
    >
      <div class="view">
        <svg :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" aria-hidden="true">
          <g
            v-for="{ line, path, arrow } in drawn"
            :key="line.key"
            class="line"
            :class="{
              pointed: line === pointedLine,
              dimmed: isDimmed(line),
              gone: !shownLines.has(line),
            }"
            :style="{ '--color': getColor(line.entry.count), '--delay': getLineDelay(line) }"
            :data-key="line.key"
            :data-label="line.label"
          >
            <!-- Invisible, but much easier to hit than the line itself. -->
            <path class="target" :d="path" />
            <path class="stroke" :d="path" />
            <path class="arrow" :d="arrow" />
          </g>
          <!-- Once more with moving dashes, on top of all the others. -->
          <g
            v-if="drawnSelected"
            class="selected-line"
            :class="{
              dimmed: isDimmed(drawnSelected.line),
              gone: !shownLines.has(drawnSelected.line),
            }"
            :style="{
              '--color': getColor(drawnSelected.line.entry.count),
              '--delay': getLineDelay(drawnSelected.line),
            }"
          >
            <path class="stroke" :d="drawnSelected.path" />
            <path class="dashes" :d="drawnSelected.path" />
            <path class="arrow" :d="drawnSelected.arrow" />
          </g>
        </svg>
        <div
          v-for="(person, i) in people"
          :key="person.id"
          class="person"
          :class="{
            gone: !shownPeople.includes(i),
            selected: isSelected(i),
            dimmed: pointedPerson !== undefined && !connected.has(i),
          }"
          :style="{
            left: `${points[i]!.x}rem`,
            top: `${points[i]!.y - layout.radius}rem`,
            '--radius': `${layout.radius}rem`,
            '--delay': `${delays[i]}s`,
          }"
        >
          <PersonAvatar
            class="picture"
            :person="person"
            @mouseenter="pointedPerson = i"
            @mouseleave="pointedPerson = undefined"
          />
          <span class="name">{{ person.name }}</span>
        </div>
      </div>
      <p v-if="!shownLines.size" class="empty">Select at least two people</p>
      <span
        v-if="pointed && pointedLine"
        class="tooltip"
        :style="{ left: `${pointed.mouse.x}rem`, top: `${pointed.mouse.y}rem` }"
      >
        {{ pointedLine.label }}
      </span>
    </div>

    <div v-if="shownLines.size" class="scale">
      <template v-if="lowest < highest">
        {{ lowest }}
        <span class="gradient" />
        {{ plural(highest, 'quote') }}
      </template>
      <template v-else>
        <span class="gradient single" />
        {{ plural(highest, 'quote') }}
      </template>
    </div>

    <div class="menu">
      <button
        type="button"
        class="menu-button"
        :aria-expanded="isMenuOpen"
        @click="isMenuOpen = !isMenuOpen"
      >
        Options <span class="chevron">▾</span>
      </button>
      <Transition name="fade">
        <div v-if="isMenuOpen" class="panel">
          <label>
            At least {{ plural(minimum, 'quote') }}
            <!-- The arrow keys move the slider, instead of going to another button. -->
            <input
              type="range"
              min="1"
              :max="highest"
              :value="minimum"
              :disabled="highest === 1"
              @input="chosenMinimum = Number(($event.target as HTMLInputElement).value)"
              @keydown.left.stop
              @keydown.right.stop
            />
            <span class="ends"
              ><span>1</span><span>{{ highest }}</span></span
            >
          </label>

          <div class="row">
            <span>People</span>
            <button type="button" @click="hiddenIds = []">All</button>
            <button type="button" @click="hiddenIds = people.map((person) => person.id)">
              None
            </button>
          </div>
          <div class="list" data-scroll-box>
            <PersonPill
              v-for="person in sortedPeople"
              :key="person.id"
              :person="person"
              :pressed="!hiddenIds.includes(person.id)"
              @click="toggle(person)"
            />
          </div>

          <div class="row">
            <span>Zoom</span>
            <button type="button" :disabled="view.zoom <= 1" @click="setView(1, 0, 0)">
              Reset
            </button>
            <button
              type="button"
              aria-label="Zoom out"
              :disabled="view.zoom <= 1"
              @click="zoomBy(1 / 1.5)"
            >
              −
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              :disabled="view.zoom >= MAX_ZOOM"
              @click="zoomBy(1.5)"
            >
              +
            </button>
          </div>
        </div>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.layout {
  /* For the lines, from the fewest quotes to the most. */
  --low: #575d9b;
  --middle: #7f87ec;
  --high: #e0e3ff;

  flex: none;
}

.graph {
  position: relative;
  user-select: none;
}

.graph.zoomed {
  cursor: grab;
  /* Dragging with a finger moves the graph instead of the page. */
  touch-action: none;
}

.graph.dragging {
  cursor: grabbing;
}

/* Cuts off whatever is out of sight when zoomed in, but not the tooltip. */
.view {
  position: absolute;
  inset: 0;
  overflow: hidden;
}

svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

path {
  fill: none;
}

.line,
.selected-line {
  transition: opacity 0.3s ease;
}

.line {
  cursor: pointer;
}

.selected-line {
  pointer-events: none;
}

/* What's between the dashes. Not see-through, because the line itself is below it. */
.selected-line .stroke {
  stroke: color-mix(in oklab, var(--color) 20%, var(--surface));
}

/* They go from who quoted to who was quoted. */
.dashes {
  stroke: var(--color);
  stroke-width: 0.18;
  stroke-dasharray: 0.7 0.5;
  animation: move-dashes 0.8s linear infinite;
}

@keyframes move-dashes {
  from {
    /* One dash and the space after it, so that it starts over without a jump. */
    stroke-dashoffset: 1.2;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dashes {
    animation: none;
  }
}

.line.dimmed,
.selected-line.dimmed {
  opacity: 0.12;
}

.line.gone,
.selected-line.gone {
  opacity: 0;
  pointer-events: none;
}

.target {
  stroke: transparent;
  stroke-width: 0.75;
}

/* Only under the mouse. Otherwise every line is as thick, and just the color says how many quotes. */
.pointed .target {
  stroke: var(--text);
  stroke-width: 0.55;
}

.pointed .arrow {
  stroke: var(--text);
  stroke-width: 0.12;
}

.stroke {
  stroke: var(--color);
  stroke-width: 0.18;
  transition: stroke 0.3s ease;
}

.arrow {
  fill: var(--color);
  transition: fill 0.3s ease;
}

.person {
  display: flex;
  position: absolute;
  flex-direction: column;
  align-items: center;
  width: 0;
  transition: 0.3s ease;
  transition-property: opacity, visibility;
}

@media (prefers-reduced-motion: no-preference) {
  .person {
    /* The middle of the picture. */
    transform-origin: 0 var(--radius);
    animation: var(--pop) var(--delay) backwards;
  }

  .line,
  .selected-line {
    animation: appear 0.3s ease var(--delay) backwards;
  }
}

.person.dimmed {
  opacity: 0.2;
}

.person.gone {
  opacity: 0;
  visibility: hidden;
}

.picture {
  /* The avatar is twice this. */
  font-size: var(--radius);
}

/* The two people whose quotes are shown. */
.selected .picture {
  /* With a gap between the picture and the ring. Together they're as wide as RING. */
  box-shadow:
    0 0 0 0.18rem var(--surface),
    0 0 0 0.35rem var(--accent-light);
}

/* Stays clear of the ring. */
.selected .name {
  transform: translateY(0.25rem);
}

.name {
  max-width: 6.5rem;
  overflow: hidden;
  font-size: 0.95rem;
  white-space: nowrap;
  text-overflow: ellipsis;
  /* Stays readable on top of the lines. */
  text-shadow:
    0 0 0.2rem var(--surface),
    0 0 0.2rem var(--surface),
    0 0 0.4rem var(--surface);
  pointer-events: none;
}

.tooltip {
  position: absolute;
  z-index: 1;
  padding: 0.3rem 0.75rem;
  border-radius: 0.4rem;
  background: var(--tooltip);
  font-size: 1.1rem;
  white-space: nowrap;
  /* Above the line instead of on it. */
  transform: translate(-50%, calc(-100% - 0.6rem));
  pointer-events: none;
}

.empty {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 1.25rem;
}

.scale {
  display: flex;
  position: absolute;
  bottom: 0.75rem;
  left: 1.25rem;
  align-items: center;
  gap: 0.5rem;
  color: var(--muted);
  font-size: 0.95rem;
  pointer-events: none;
}

.gradient {
  width: 8rem;
  height: 0.6rem;
  border-radius: 0.3rem;
  background: linear-gradient(to right in oklab, var(--low), var(--middle), var(--high));
}

.gradient.single {
  width: 1.5rem;
  background: var(--middle);
}

/* In the corner of the box around the graph and the tabs. */
.menu {
  display: flex;
  position: absolute;
  z-index: 2;
  top: 0.75rem;
  right: 0.75rem;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.5rem;
}

.row button {
  padding: 0.1rem 0.7rem;
  font-size: 1rem;
}

.menu-button {
  padding: 0.3rem 1rem;
  font-size: 1.1rem;
}

.chevron {
  display: inline-block;
  transition: transform 0.17s ease;
}

[aria-expanded='true'] .chevron {
  transform: rotate(180deg);
}

.panel {
  display: grid;
  gap: 0.75rem;
  width: 14rem;
  padding: 0.9rem;
  border: 0.1rem solid var(--control);
  border-radius: 0.75rem;
  background: var(--background);
  box-shadow: 0 0.5rem 1.5rem rgb(0 0 0 / 40%);
}

.row {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.row > span {
  flex: 1;
}

input {
  display: block;
  width: 100%;
  margin: 0.5rem 0 0;
  accent-color: var(--accent-light);
  cursor: pointer;
}

/* Smaller than usual, to stay clear of the numbers. */
input:focus-visible {
  outline-width: 0.15rem;
  outline-offset: 0.1rem;
  border-radius: 0.25rem;
}

.ends {
  display: flex;
  justify-content: space-between;
  color: var(--muted);
  font-size: 0.9rem;
}

.list {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  max-height: 11.5rem;
  padding-right: 0.5rem;
  overflow-y: auto;
  scrollbar-color: var(--muted) transparent;
}

.list .pill {
  font-size: 0.95rem;
}
</style>
