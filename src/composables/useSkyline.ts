import { computed, onScopeDispose, reactive, ref, shallowRef, watch } from 'vue'
import type { Result } from '@/lib/skyline/build'
import { t } from '@/lib/i18n'
import { maxSlopeForFootprint } from '@/lib/skyline/build'
import type { ErrorCode } from '@/lib/skyline/error'
import { errorCode, SkylineError } from '@/lib/skyline/error'
import type { PresetId, Settings } from '@/lib/skyline/settings'
import { matchPreset, presets } from '@/lib/skyline/settings'
import { writeStl } from '@/lib/skyline/stl'
import type { LoadInfo, Reply, Request } from '@/lib/skyline/worker'

type WithoutId<T> = T extends unknown ? Omit<T, 'id'> : never

export function useSkyline() {
  const worker = new Worker(new URL('../lib/skyline/worker.ts', import.meta.url), { type: 'module' })
  onScopeDispose(() => worker.terminate())

  const waiting = new Map<number, { resolve: (v: never) => void, reject: (e: Error) => void }>()
  let nextId = 0
  worker.onmessage = ({ data }: MessageEvent<Reply>) => {
    const w = waiting.get(data.id)
    waiting.delete(data.id)
    if (data.ok) w?.resolve(data.value as never)
    else w?.reject(new SkylineError(data.error))
  }
  worker.onerror = () => {
    for (const w of waiting.values()) w.reject(new SkylineError('unknown'))
    waiting.clear()
  }
  function ask<T>(message: WithoutId<Request>, transfer: Transferable[] = []): Promise<T> {
    const id = nextId++
    return new Promise<T>((resolve, reject) => {
      waiting.set(id, { resolve, reject })
      worker.postMessage({ ...message, id }, transfer)
    })
  }

  const settings = reactive<Settings>({ ...presets[0]!.settings })
  const presetId = ref<PresetId>(presets[0]!.id)
  /** Nur das Teststück zeigen und herunterladen */
  const sample = ref(false)
  const info = shallowRef<LoadInfo>()
  const result = shallowRef<Result>()
  const fileName = ref('')
  const error = ref<ErrorCode>()
  const loading = ref(false)

  /** Die Werte weichen vom gewählten Preset ab */
  const changed = computed(() => matchPreset(settings)?.id !== presetId.value)
  const maxSlope = computed(() => settings.keepFootprint && info.value
    ? Math.floor(maxSlopeForFootprint(info.value.margin, info.value.baseHeight, settings.scale))
    : 45)

  // Es läuft immer nur ein Umbau. Was währenddessen verstellt wird, kommt danach in einem Rutsch.
  let dirty = false
  let failed = false
  let running: Promise<void> | undefined
  function rebuild(): Promise<void> {
    dirty = true
    running ??= (async () => {
      while (dirty) {
        dirty = false
        try {
          result.value = await ask<Result>({ type: 'build', settings: { ...settings }, sample: sample.value })
          error.value = undefined
          failed = false
        }
        catch (e) {
          failed = true
          error.value = errorCode(e)
        }
      }
      running = undefined
    })()
    return running
  }

  watch(maxSlope, (max) => { if (settings.slope > max) settings.slope = max })
  watch([settings, sample], () => { if (info.value) rebuild() })

  async function load(source: File | (() => Promise<File>)) {
    if (loading.value) return
    loading.value = true
    error.value = undefined
    try {
      const file = source instanceof File ? source : await source()
      const buffer = await file.arrayBuffer()
      info.value = await ask<LoadInfo>({ type: 'load', buffer }, [buffer])
      fileName.value = file.name
      sample.value = false
      if (settings.slope > maxSlope.value) settings.slope = maxSlope.value
      await rebuild()
    }
    catch (e) {
      error.value = errorCode(e)
    }
    finally {
      loading.value = false
    }
  }

  const loadExample = () => load(async () => {
    const name = 'Tschucki-2026-github-skyline.stl'
    const response = await fetch(`${import.meta.env.BASE_URL}examples/${name}.gz`).catch(() => undefined)
    if (!response?.ok) throw new SkylineError('example-failed')
    const blob = await response.blob()
    // Manche Server entpacken .gz schon auf dem Weg, dann beginnt die Datei nicht mehr mit 1f 8b
    const [a, b] = new Uint8Array(await blob.slice(0, 2).arrayBuffer())
    if (a !== 0x1F || b !== 0x8B) return new File([blob], name)
    return new File([await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).blob()], name)
  })

  function applyPreset(id: PresetId) {
    const p = presets.find(p => p.id === id)
    if (!p) return
    presetId.value = id
    Object.assign(settings, p.settings)
  }

  async function download() {
    await running // erst den letzten Stand fertig bauen
    if (!result.value || failed) return
    const url = URL.createObjectURL(new Blob([writeStl(result.value.triangles)], { type: 'model/stl' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${fileName.value.replace(/\.stl$/i, '')}-${changed.value ? t.value.custom : presetId.value}${result.value.sample ? '-test' : ''}.stl`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  return { settings, sample, presetId, changed, maxSlope, info, result, fileName, error, loading, load, loadExample, applyPreset, download }
}
