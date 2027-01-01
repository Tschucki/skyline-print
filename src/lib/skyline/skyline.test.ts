import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import Module from 'manifold-3d'
import type { ManifoldToplevel } from 'manifold-3d'
import { beforeAll, describe, expect, it } from 'vitest'
import { createBuilder, prepare } from './build'
import { parseSkyline } from './parse'
import { matchPreset, presets } from './settings'
import { readStl, writeStl } from './stl'

/** Quader aus 12 Dreiecken, so wie gh-skyline sie schreibt */
function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number[] {
  const p = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]
  return [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]]
    .flatMap(f => f.flatMap(i => p[i]!))
}

/** Kleine Skyline mit Diagonalkontakt und einem „L“ aus Pixeln */
function sample(): Float32Array {
  const t = box(0, 0, -10, 42.5, 27.5, 0)
  t.push(...box(5, 5, 0, 7.5, 7.5, 12), ...box(7.5, 7.5, 0, 10, 10, 5), ...box(35, 20, 0, 37.5, 22.5, 25))
  const px = 0.1
  for (let i = 0; i < 50; i++) for (let j = 0; j < 9; j++) t.push(...box(10 + j * px, -1, -8 + i * px, 10 + (j + 1) * px, 0, -8 + (i + 1) * px))
  for (let i = 0; i < 9; i++) for (let j = 9; j < 30; j++) t.push(...box(10 + j * px, -1, -8 + i * px, 10 + (j + 1) * px, 0, -8 + (i + 1) * px))
  return new Float32Array(t)
}

/** Jede Kante gehört im geschlossenen Netz zu genau zwei Dreiecken */
function openEdges(tri: Float32Array): number {
  const edges = new Map<string, number>()
  for (let t = 0; t < tri.length; t += 9) {
    const v = [0, 3, 6].map(o => `${tri[t + o]},${tri[t + o + 1]},${tri[t + o + 2]}`)
    for (let i = 0; i < 3; i++) {
      const e = [v[i]!, v[(i + 1) % 3]!].sort().join('|')
      edges.set(e, (edges.get(e) ?? 0) + 1)
    }
  }
  return [...edges.values()].filter(n => n !== 2).length
}

let wasm: ManifoldToplevel
beforeAll(async () => { wasm = await Module(); wasm.setup() })

const sources: [string, () => Float32Array][] = [
  ['künstliche Skyline', sample],
  ['mitgeliefertes Beispiel', () => {
    const b = gunzipSync(readFileSync('public/examples/Tschucki-2026-github-skyline.stl.gz'))
    return readStl(new Uint8Array(b).buffer)
  }],
]

describe.each(sources)('%s', (_, load) => {
  let builder: ReturnType<typeof createBuilder>
  let size: number[]
  beforeAll(() => {
    const sky = prepare(wasm, parseSkyline(load()))
    builder = createBuilder(wasm, sky)
    const { base, towers } = sky.parts
    size = [base.max[0] - base.min[0], base.max[1] - base.min[1], 10 + Math.max(...towers.map(t => t.max[2]))]
  })

  it.each(presets)('Preset $id ergibt ein geschlossenes Netz', ({ settings }) => {
    const r = builder.build(settings)
    expect(openEdges(readStl(writeStl(r.triangles)))).toBe(0)
    expect(r.size[2]).toBeCloseTo(size[2]!, settings.snapToLayer ? 0 : 3)
    if (settings.textSupportFree) expect(r.overhang).toBeLessThan(45.1)
    if (settings.slope && settings.keepFootprint) {
      expect(r.size[0]).toBeCloseTo(size[0]!, 3)
      expect(r.size[1]).toBeCloseTo(size[1]!, 3)
    }
  })

  it.each(presets)('Teststück zu $id ist klein, geschlossen und steht auf dem Druckbett', ({ settings }) => {
    const full = builder.build(settings)
    const r = builder.build(settings, true)
    expect(openEdges(readStl(writeStl(r.triangles)))).toBe(0)
    expect(r.volume).toBeLessThan(full.volume * 0.25)
    expect(r.size[0]).toBeLessThan(50)
    if (settings.textSupportFree) expect(r.overhang).toBeLessThan(45.1)
    // Beide Ausschnitte liegen unten auf
    const onBed = [...r.triangles].filter((_, i) => i % 3 === 0 && r.triangles[i + 2]! < 1e-4)
    expect(Math.min(...onBed)).toBeLessThan(1)
    expect(Math.max(...onBed)).toBeGreaterThan(r.size[0] - 1)
    // Gerundete Türme enden auch im Ausschnitt auf einer ganzen Schicht
    if (settings.snapToLayer) expect(Math.abs(r.size[2] / settings.layerHeight - Math.round(r.size[2] / settings.layerHeight))).toBeLessThan(1e-3)
  })

  it('bleibt auch bei zu großer Neigung in der Grundfläche', () => {
    const r = builder.build({ ...presets[0]!.settings, slope: 45 })
    expect(r.size[0]).toBeCloseTo(size[0]!, 3)
  })

  it('liefert mit gemerkten Teilen dasselbe wie frisch gebaut', () => {
    const fresh = (i: number) => {
      const b = createBuilder(wasm, prepare(wasm, parseSkyline(load())))
      const r = b.build(presets[i]!.settings)
      b.dispose()
      return r
    }
    // hin und zurück, damit alte Zwischenstände auffallen würden
    for (const i of [0, 3, 1, 0, 4]) {
      const r = builder.build(presets[i]!.settings)
      const f = fresh(i)
      expect(r.volume).toBeCloseTo(f.volume, 5)
      expect(r.size).toEqual(f.size)
    }
  })

  it('hält extreme Werte aus', () => {
    for (const text of ['raised', 'engraved', 'none'] as const) {
      for (const scale of [0.5, 2]) {
        for (const slope of [0, 45]) {
          for (const sample of [false, true]) {
            const r = builder.build({ slope, keepFootprint: false, footChamfer: 0.8, text, textDepth: 1.5, textBold: 0.3, textSupportFree: true, towerScale: 2, snapToLayer: true, scale, nozzle: 0.8, layerHeight: 0.28 }, sample)
            expect(openEdges(r.triangles), `${text} ${scale} ${slope} ${sample}`).toBe(0)
            expect(r.overhang, `${text} ${scale} ${slope} ${sample}`).toBeLessThan(45.1)
          }
        }
      }
    }
  })
})

it('kennt das Maß der Originaldatei samt Schrift', () => {
  const { size } = parseSkyline(sample())
  expect(size.map(v => Number(v.toFixed(3)))).toEqual([42.5, 28.5, 35])
})

it('erkennt fremde Dateien', () => {
  expect(() => parseSkyline(new Float32Array(box(0, 0, 0, 1, 1, 1)))).toThrow('not-a-skyline')
  expect(() => readStl(new TextEncoder().encode('hallo').buffer as ArrayBuffer)).toThrow('unreadable')
})

it('ordnet jedes Preset sich selbst zu', () => {
  for (const p of presets) expect(matchPreset({ ...p.settings })?.id).toBe(p.id)
})
