<script setup lang="ts">
import { ChevronDown } from '@lucide/vue'
import { useEventListener, useLocalStorage } from '@vueuse/core'
import { computed, defineAsyncComponent, ref, useTemplateRef } from 'vue'
import PageFooter from '@/components/PageFooter.vue'
import PresetPicker from '@/components/PresetPicker.vue'
import SettingsForm from '@/components/SettingsForm.vue'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Spinner } from '@/components/ui/spinner'
import { useSkyline } from '@/composables/useSkyline'
import { formatNumber, t } from '@/lib/i18n'

// Die 3D-Bibliothek ist groß. Sie lädt im Hintergrund, während man die Datei aussucht.
const viewerModule = import('@/components/ModelViewer.vue')
const ModelViewer = defineAsyncComponent(() => viewerModule)

const { settings, presetId, changed, maxSlope, result, fileName, error, loading, load, loadExample, applyPreset, download } = useSkyline()

const input = useTemplateRef('input')
const dragging = ref(false)
const showSettings = useLocalStorage('skyline-settings-open', false)

const problems = computed(() => {
  const r = result.value
  if (!r) return []
  const list: { text: string, fix?: { label: string, run: () => void } }[] = []
  if (r.overhang > 46) {
    list.push({
      text: t.value.needsSupports,
      fix: { label: t.value.textSupportFree, run: () => { settings.textSupportFree = true } },
    })
  }
  if (r.textTooThin) {
    list.push({
      text: t.value.textTooThin,
      fix: settings.textBold < 0.3
        ? { label: t.value.textBold, run: () => { settings.textBold = Math.min(0.3, Number((settings.textBold + 0.1).toFixed(2))) } }
        : undefined,
    })
  }
  if (r.textBeyondFoot > 0.05) list.push({ text: t.value.textBeyondFoot.replace('{mm}', formatNumber(r.textBeyondFoot, 1)) })
  return list
})

function pick(event: Event) {
  const el = event.target as HTMLInputElement
  const file = el.files?.[0]
  el.value = ''
  if (file) load(file)
}

// Die ganze Seite nimmt Dateien an, sonst öffnet der Browser sie statt der App
useEventListener(window, 'dragover', (e) => { e.preventDefault(); dragging.value = true })
useEventListener(window, 'dragleave', (e) => { if (!e.relatedTarget) dragging.value = false })
useEventListener(window, 'drop', (e) => {
  e.preventDefault()
  dragging.value = false
  const file = e.dataTransfer?.files[0]
  if (file) load(file)
})
</script>

<template>
  <input ref="input" type="file" accept=".stl" class="hidden" @change="pick">
  <div v-if="dragging" class="pointer-events-none fixed inset-2 z-50 rounded-lg border-2 border-ring" />

  <main v-if="!result" class="relative flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
    <h1 class="text-2xl font-semibold">
      {{ t.title }}
    </h1>
    <p class="text-muted-foreground">
      {{ t.drop }}
    </p>
    <div class="flex flex-wrap justify-center gap-2">
      <Button size="lg" :disabled="loading" @click="input?.click()">
        {{ t.choose }}
      </Button>
      <Button size="lg" variant="outline" :disabled="loading" @click="loadExample">
        {{ t.example }}
      </Button>
    </div>
    <Spinner :class="!loading && 'invisible'" />
    <p v-if="error" role="alert" class="max-w-md text-sm text-destructive">
      {{ t.errors[error] }}
    </p>
    <PageFooter class="absolute bottom-6" />
  </main>

  <div v-else class="flex min-h-dvh flex-col lg:h-dvh lg:flex-row">
    <main class="flex min-w-0 flex-1 flex-col lg:order-2">
      <header class="flex flex-wrap items-center gap-2 px-4 py-3">
        <div class="min-w-0 basis-full sm:flex-1 sm:basis-0">
          <p class="truncate text-sm font-medium">
            {{ fileName }}
          </p>
          <p class="text-sm text-muted-foreground tabular-nums">
            {{ result.size.map(v => formatNumber(v, 1)).join(' × ') }} mm
          </p>
        </div>
        <Button variant="outline" :disabled="loading" @click="input?.click()">
          <Spinner v-if="loading" />
          {{ t.otherFile }}
        </Button>
        <Button :disabled="loading" @click="download">
          {{ t.download }}
        </Button>
      </header>

      <div class="relative h-[45dvh] lg:h-auto lg:min-h-0 lg:flex-1">
        <ModelViewer class="absolute inset-0" :triangles="result.triangles" :size="result.size" :mark-overhangs="result.overhang > 46" />
      </div>

      <div class="min-h-14 space-y-1 p-4 text-sm" aria-live="polite">
        <p v-if="error" class="text-destructive">
          {{ t.errors[error] }}
        </p>
        <template v-else>
          <p v-for="p in problems" :key="p.text">
            {{ p.text }}
            <Button v-if="p.fix" variant="link" class="h-auto p-0 underline" @click="p.fix.run">
              {{ p.fix.label }}
            </Button>
          </p>
          <p v-if="!problems.length" class="text-muted-foreground">
            {{ t.printable }}
          </p>
        </template>
      </div>
    </main>

    <aside class="space-y-6 p-4 lg:order-1 lg:w-84 lg:shrink-0 lg:overflow-y-auto lg:border-r lg:[scrollbar-gutter:stable]">
      <PresetPicker :selected="presetId" @select="applyPreset" />
      <Collapsible v-model:open="showSettings">
        <div class="flex h-8 items-center justify-between">
          <CollapsibleTrigger as-child>
            <Button variant="ghost" class="-ml-2.5">
              {{ t.customize }}
              <ChevronDown class="transition-transform" :class="showSettings && 'rotate-180'" />
            </Button>
          </CollapsibleTrigger>
          <Button v-if="changed" variant="ghost" class="-mr-2.5 text-muted-foreground" @click="applyPreset(presetId)">
            {{ t.reset }}
          </Button>
        </div>
        <CollapsibleContent class="pt-4">
          <SettingsForm :settings="settings" :max-slope="maxSlope" />
        </CollapsibleContent>
      </Collapsible>
      <PageFooter />
    </aside>
  </div>
</template>
