<script setup lang="ts">
import { onMounted, onUnmounted, ref, useTemplateRef } from 'vue'
import { vFocus } from '../lib/focus'
import { ExportError, loadExportFile, loadSampleExport } from '../lib/load-export'
import { openExport } from '../store'
import type { QuizExport } from '../types/quiz-export'

const fileInput = useTemplateRef('fileInput')
const error = ref('')
const loading = ref(false)
const dragging = ref(false)

async function load(getExport: () => Promise<QuizExport>) {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    openExport(await getExport())
  } catch (e) {
    if (!(e instanceof ExportError)) console.error(e)
    error.value = e instanceof ExportError ? e.message : 'Something went wrong loading the quotes.'
  } finally {
    loading.value = false
  }
}

function onPick(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  // Cleared so that picking the same file again after an error still fires `change`.
  input.value = ''
  if (file) load(() => loadExportFile(file))
}

// On the window, because a file dropped outside a drop zone makes the browser leave the app.
function onDragOver(event: DragEvent) {
  event.preventDefault()
  dragging.value = true
}

function onDragLeave(event: DragEvent) {
  // `relatedTarget` is null only when the drag leaves the window.
  if (!event.relatedTarget) dragging.value = false
}

function onDrop(event: DragEvent) {
  event.preventDefault()
  dragging.value = false
  const files = event.dataTransfer?.files
  if (!files?.length) return
  if (files.length > 1) {
    error.value = 'Drop just one file.'
    return
  }
  const file = files[0]!
  load(() => loadExportFile(file))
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
  <h1>Quote Quiz</h1>
  <div class="drop-zone" :class="{ dragging }">
    <p>Drop your quotes file here</p>
    <button type="button" class="primary" v-focus :disabled="loading" @click="fileInput?.click()">
      Choose a file
    </button>
    <input ref="fileInput" type="file" accept=".json,application/json" hidden @change="onPick" />
  </div>
  <p v-if="error" class="error" role="alert">{{ error }}</p>
  <p class="note">The file stays in this browser. It's never uploaded.</p>
  <button type="button" :disabled="loading" @click="load(loadSampleExport)">
    Try it with sample quotes
  </button>
</template>

<style scoped>
.drop-zone {
  display: grid;
  justify-items: center;
  gap: 1.5rem;
  width: min(100%, 40rem);
  padding: 3rem 2rem;
  border: 0.2rem dashed var(--muted);
  border-radius: 1rem;
  font-size: 1.5rem;
}

.drop-zone.dragging {
  border-color: var(--accent);
  background: var(--surface);
}

.error {
  max-width: 40rem;
  padding: 1rem 1.5rem;
  border-radius: 0.5rem;
  background: var(--error);
  color: var(--background);
  overflow-wrap: anywhere;
}

.note {
  color: var(--muted);
}
</style>
