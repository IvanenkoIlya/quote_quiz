<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, useTemplateRef } from 'vue'
import {
  loadCustomizationFile,
  loadSampleCustomization,
  matchCustomization,
} from '../lib/customization'
import { vFocus } from '../lib/focus'
import { ExportError, loadExportFile, loadSampleExport } from '../lib/load-export'
import { plural } from '../lib/recap'
import { openExport, store } from '../store'

type FileKind = 'quotes' | 'customization'

const quotesInput = useTemplateRef('quotesInput')
const customizationInput = useTemplateRef('customizationInput')
const startButton = useTemplateRef('startButton')
const errors = ref<Record<FileKind, string>>({ quotes: '', customization: '' })
const loading = ref(false)
/** Where a dragged file would go. */
const dragging = ref<FileKind>()

const matched = computed(() =>
  store.customizationFile && store.quotesFile
    ? matchCustomization(store.customizationFile.content, store.quotesFile.content)
    : undefined,
)
/** None of these stop the quiz, because whatever is wrong is just left out. */
const problems = computed(() => [
  ...(store.customizationFile?.content.problems ?? []),
  ...(matched.value?.problems ?? []),
])

const customizationSummary = computed(() => {
  if (!store.customizationFile) return ''
  const { colors, slides } = store.customizationFile.content
  const texts = Object.values(slides).flatMap((text) => Object.keys(text)).length
  const colorCount = matched.value?.personColors.size ?? Object.keys(colors).length
  if (!colorCount && !texts) return 'Nothing is filled in yet'
  return `${plural(colorCount, 'color')} · ${plural(texts, 'custom text')}`
})

/** A file that can't be used also replaces the last one, so that it's clear what will be used. */
async function load(kind: FileKind, action: () => Promise<void>) {
  if (loading.value) return
  loading.value = true
  errors.value[kind] = ''
  try {
    await action()
  } catch (e) {
    if (!(e instanceof ExportError)) console.error(e)
    errors.value[kind] =
      e instanceof ExportError ? e.message : 'Something went wrong loading this file.'
  } finally {
    loading.value = false
  }
  if (store.quotesFile && !errors.value[kind]) {
    await nextTick()
    startButton.value?.focus()
  }
}

function loadFile(kind: FileKind, file: File) {
  load(kind, async () => {
    if (kind === 'quotes') {
      store.quotesFile = null
      store.quotesFile = { name: file.name, content: await loadExportFile(file) }
    } else {
      store.customizationFile = null
      store.customizationFile = { name: file.name, content: await loadCustomizationFile(file) }
    }
  })
}

function loadSamples() {
  load('quotes', async () => {
    const [quotes, customization] = await Promise.all([
      loadSampleExport(),
      loadSampleCustomization(),
    ])
    store.quotesFile = { name: 'Sample quotes', content: quotes }
    store.customizationFile = { name: 'Sample customization', content: customization }
    errors.value.customization = ''
  })
}

function removeCustomization() {
  store.customizationFile = null
  errors.value.customization = ''
}

function start() {
  if (!store.quotesFile || loading.value) return
  openExport(
    store.quotesFile.content,
    matched.value?.personColors ?? new Map(),
    store.customizationFile?.content.slides ?? {},
  )
}

function onPick(kind: FileKind, event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  // Cleared so that picking the same file again after changing it still fires `change`.
  input.value = ''
  if (file) loadFile(kind, file)
}

/** Anything that isn't dropped on the customization is for the quotes. */
function getTarget(event: DragEvent): FileKind {
  const isCustomization =
    event.target instanceof Element && event.target.closest('[data-drop="customization"]')
  return isCustomization ? 'customization' : 'quotes'
}

// On the window, because a file dropped outside a drop zone makes the browser leave the app.
function onDragOver(event: DragEvent) {
  event.preventDefault()
  dragging.value = getTarget(event)
}

function onDragLeave(event: DragEvent) {
  // `relatedTarget` is null only when the drag leaves the window.
  if (!event.relatedTarget) dragging.value = undefined
}

function onDrop(event: DragEvent) {
  event.preventDefault()
  dragging.value = undefined
  const kind = getTarget(event)
  const files = event.dataTransfer?.files
  if (!files?.length) return
  if (files.length > 1) {
    errors.value[kind] = 'Drop the files one at a time, each in its own box.'
    return
  }
  loadFile(kind, files[0]!)
}

onMounted(() => {
  window.addEventListener('dragover', onDragOver)
  window.addEventListener('dragleave', onDragLeave)
  window.addEventListener('drop', onDrop)
})

onUnmounted(() => {
  window.removeEventListener('dragover', onDragOver)
  window.removeEventListener('dragleave', onDragLeave)
  window.removeEventListener('drop', onDrop)
})
</script>

<template>
  <h1>Quote Recap</h1>

  <div class="files">
    <section
      data-drop="quotes"
      :class="{ dragging: dragging === 'quotes', loaded: store.quotesFile }"
    >
      <h2>Quotes</h2>
      <div class="status">
        <template v-if="store.quotesFile">
          <p class="file-name">{{ store.quotesFile.name }}</p>
          <p class="note">
            {{ store.quotesFile.content.server_name }} · {{ store.quotesFile.content.timeframe }} ·
            {{ plural(store.quotesFile.content.quotes.length, 'quote') }}
          </p>
        </template>
        <p v-else class="note">Drop your quotes file here</p>
      </div>
      <button
        v-focus="!store.quotesFile"
        type="button"
        :class="{ primary: !store.quotesFile }"
        aria-label="Choose a quotes file"
        :disabled="loading"
        @click="quotesInput?.click()"
      >
        {{ store.quotesFile ? 'Replace' : 'Choose a file' }}
      </button>
      <input
        ref="quotesInput"
        type="file"
        accept=".json,application/json"
        hidden
        @change="onPick('quotes', $event)"
      />
      <p v-if="errors.quotes" class="error" role="alert">{{ errors.quotes }}</p>
    </section>

    <section
      data-drop="customization"
      :class="{ dragging: dragging === 'customization', loaded: store.customizationFile }"
    >
      <h2>Customization <span class="optional">(optional)</span></h2>
      <div class="status">
        <template v-if="store.customizationFile">
          <p class="file-name">{{ store.customizationFile.name }}</p>
          <p class="note">{{ customizationSummary }}</p>
        </template>
        <p v-else class="note">Drop a file with your own colors and titles here</p>
      </div>
      <div class="actions">
        <button
          type="button"
          aria-label="Choose a customization file"
          :disabled="loading"
          @click="customizationInput?.click()"
        >
          {{ store.customizationFile ? 'Replace' : 'Choose a file' }}
        </button>
        <button
          v-if="store.customizationFile"
          type="button"
          aria-label="Remove the customization"
          :disabled="loading"
          @click="removeCustomization"
        >
          Remove
        </button>
      </div>
      <input
        ref="customizationInput"
        type="file"
        accept=".json,application/json"
        hidden
        @change="onPick('customization', $event)"
      />
      <p v-if="errors.customization" class="error" role="alert">{{ errors.customization }}</p>
    </section>
  </div>

  <div v-if="problems.length" class="problems" role="alert">
    <h2>Some of the customization won’t be used</h2>
    <ul data-scroll-box>
      <li v-for="(problem, i) in problems" :key="i">{{ problem }}</li>
    </ul>
  </div>

  <div class="actions">
    <button type="button" :disabled="loading" @click="loadSamples">Use the sample files</button>
    <button
      ref="startButton"
      v-focus="!!store.quotesFile"
      type="button"
      class="primary"
      :disabled="!store.quotesFile || loading"
      @click="start"
    >
      Start
    </button>
  </div>
</template>

<style scoped>
.files {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.5rem;
  width: min(100%, 64rem);
}

section {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5rem;
  padding: 2rem;
  border: 0.2rem dashed var(--muted);
  border-radius: 1rem;
}

section.loaded {
  border-style: solid;
  border-color: var(--raised);
  background: var(--surface);
}

section.dragging {
  border-color: var(--accent-light);
  background: var(--surface);
}

.optional {
  color: var(--muted);
  font-weight: 400;
}

/* Has room for both lines from the start, so that the buttons stay where they are. */
.status {
  display: grid;
  align-content: center;
  width: 100%;
  min-height: 3.75rem;
  font-size: 1.25rem;
  overflow-wrap: anywhere;
}

.file-name {
  font-weight: 700;
}

.error {
  width: 100%;
  padding: 0.75rem 1.25rem;
  border-radius: 0.5rem;
  background: var(--error);
  overflow-wrap: anywhere;
}

.problems {
  width: min(100%, 64rem);
  padding: 1.25rem 1.5rem;
  border-radius: 1rem;
  background: var(--surface);
  text-align: left;
}

.problems h2 {
  color: var(--error-light);
}

ul {
  max-height: 9rem;
  margin: 0.75rem 0 0;
  padding: 0 0 0 1.5rem;
  overflow-y: auto;
  overflow-wrap: anywhere;
  scrollbar-color: var(--muted) transparent;
}
</style>
