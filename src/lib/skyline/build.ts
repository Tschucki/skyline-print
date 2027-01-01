import type { CrossSection, Manifold, ManifoldToplevel } from 'manifold-3d'
import type { Box, SkylineParts } from './parse'
import type { Settings } from './settings'
import { SkylineError } from './error'
import { textSpan, towerSpan } from './sample'
import { scope } from './scope'
import { normal } from './stl'

type Polygons = [number, number][][]

export interface Skyline {
  parts: SkylineParts
  /** Umriss von Schrift und Logo in der Frontfläche, Ursprung in deren Mitte */
  outline: Polygons
}

export interface Result {
  /** Nur das Teststück, nicht die ganze Skyline */
  sample: boolean
  triangles: Float32Array
  size: [number, number, number]
  /** Volumen in cm³ bei 100 % Füllung */
  volume: number
  /** Steilster Überhang in Grad, 0 = senkrechte Wand, 90 = waagerechte Unterseite */
  overhang: number
  /** Striche, die schmaler als die Düse sind */
  textTooThin: boolean
  /** So weit ragt die Schrift vorn über den Fuß hinaus, in mm */
  textBeyondFoot: number
}

/** So viel Rand bleibt auf der Deckfläche um die Türme herum. */
const LEDGE = 0.5
/** So tief stecken Buchstaben in der Wand, damit sie sicher verbunden sind. */
const EMBED = 0.4
/** Abstand der beiden Ausschnitte im Teststück. */
const SAMPLE_GAP = 5
const rad = (deg: number) => deg * Math.PI / 180

/** Steilste Neigung, bei der das Podium nicht größer wird als im Original. */
export function maxSlopeForFootprint(margin: number, baseHeight: number, scale = 1): number {
  return Math.max(0, Math.atan((margin * scale - LEDGE) / (baseHeight * scale)) * 180 / Math.PI)
}

/** Fasst die Pixel zu glatten Umrissen zusammen. Das muss je Datei nur einmal laufen. */
export function prepare({ CrossSection }: ManifoldToplevel, parts: SkylineParts): Skyline {
  if (!parts.pixels.length) return { parts, outline: [] }
  const { base } = parts
  const cx = (base.min[0] + base.max[0]) / 2
  const cz = (base.min[2] + base.max[2]) / 2
  const grow = 0.002
  const outline = scope((keep) => {
    const strips: Polygons = mergeRows(parts.pixels).map(({ min, max }) => {
      const x0 = min[0] - cx - grow, x1 = max[0] - cx + grow
      const z0 = min[2] - cz - grow, z1 = max[2] - cz + grow
      return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
    })
    let s: CrossSection = keep(CrossSection.nonZero(strips))
    s = keep(s.offset(-grow, 'Miter'))
    // Treppenstufen der Pixel (0,07 mm) glätten
    s = keep(s.offset(0.03, 'Round'))
    s = keep(s.offset(-0.06, 'Round'))
    s = keep(s.offset(0.03, 'Round'))
    s = keep(s.simplify(0.02))
    return s.decompose().map(keep).filter(p => p.area() > 0.02).flatMap(p => p.toPolygons() as Polygons)
  })
  return { parts, outline }
}

/** Verbindet nebeneinanderliegende Pixel einer Zeile, damit viel weniger Flächen zu vereinen sind. */
function mergeRows(pixels: Box[]): Box[] {
  const sorted = [...pixels].sort((a, b) => a.min[2] - b.min[2] || a.min[0] - b.min[0])
  const rows: Box[] = []
  for (const p of sorted) {
    const last = rows.at(-1)
    if (last && last.min[2] === p.min[2] && last.max[2] === p.max[2] && p.min[0] - last.max[0] < 1e-3) {
      last.max[0] = Math.max(last.max[0], p.max[0])
    }
    else rows.push({ min: [...p.min], max: [...p.max] })
  }
  return rows
}

/** Merkt sich das zuletzt gebaute Teil, solange sich dessen Werte nicht ändern. */
function cached<T extends { delete(): void }>() {
  let key = ''
  let value: T | undefined
  return {
    get(nextKey: string, make: () => T): T {
      if (value && key === nextKey) return value
      const next = make()
      value?.delete()
      value = next
      key = nextKey
      return next
    },
    clear() { value?.delete(); value = undefined },
  }
}

export function createBuilder(wasm: ManifoldToplevel, skyline: Skyline) {
  const towers = cached<Manifold>()
  const letters = cached<CrossSection>()
  return {
    build: (s: Settings, sample = false) => build(wasm, skyline, s, sample, { towers, letters }),
    dispose() { towers.clear(); letters.clear() },
  }
}

interface Cache {
  towers: ReturnType<typeof cached<Manifold>>
  letters: ReturnType<typeof cached<CrossSection>>
}

/** Alle Türme als ein Körper. Sie reichen 0,5 mm in das Podium, damit alles verbunden ist. */
function buildTowers({ Manifold }: ManifoldToplevel, { base, towers }: SkylineParts, height: number, s: Settings): Manifold {
  return scope((keep) => {
    const k = s.scale
    const tops = towers.map(t => towerTop(t, base, height, s))
    const column = (x: number, y: number, z: number, w: number, d: number, top: number) =>
      keep(keep(Manifold.cube([w, d, top - z])).translate(x, y, z))
    return Manifold.union([
      ...towers.map((t, i) => column(
        (t.min[0] - base.min[0]) * k, (t.min[1] - base.min[1]) * k, height - 0.5,
        (t.max[0] - t.min[0]) * k, (t.max[1] - t.min[1]) * k, tops[i]!,
      )),
      ...cornerWelds(towers, tops, height).map(w => column(
        (w.x - base.min[0]) * k - 0.05, (w.y - base.min[1]) * k - 0.05, w.bottom, 0.1, 0.1, w.top,
      )),
    ])
  })
}

function build(wasm: ManifoldToplevel, skyline: Skyline, s: Settings, sample: boolean, cache: Cache): Result {
  const { Manifold, CrossSection } = wasm
  const { base, margin } = skyline.parts
  const k = s.scale
  const width = (base.max[0] - base.min[0]) * k
  const depth = (base.max[1] - base.min[1]) * k
  const height = (base.max[2] - base.min[2]) * k

  const maxSlope = s.keepFootprint ? maxSlopeForFootprint(margin, height / k, k) : 45
  const a = rad(Math.min(Math.max(s.slope, 0), maxSlope, 45))
  const run = height * Math.tan(a)
  // Erst den freien Rand oben nutzen, nur der Rest macht den Fuß größer
  const inset = Math.min(run, Math.max(0, margin * k - LEDGE))
  const grow = run - inset

  return scope((keep) => {
    const rect = (outset: number, z: number): [number, number, number][] => [
      [-outset, -outset, z], [width + outset, -outset, z],
      [-outset, depth + outset, z], [width + outset, depth + outset, z],
    ]
    const c = Math.min(Math.max(s.footChamfer, 0), height / 4)
    const podium = keep(Manifold.hull(c > 0
      ? [...rect(grow - c * (1 + Math.tan(a)), 0), ...rect(grow - c * Math.tan(a), c), ...rect(-inset, height)]
      : [...rect(grow, 0), ...rect(-inset, height)]))

    const towers = cache.towers.get(
      [k, s.towerScale, s.snapToLayer && s.layerHeight].join(),
      () => buildTowers(wasm, skyline.parts, height, s),
    )
    const solids: Manifold[] = [podium, towers]
    let textTooThin = false
    let textBeyondFoot = 0
    let cutter: Manifold | undefined
    let letters: CrossSection | undefined
    if (s.text !== 'none' && skyline.outline.length && s.textDepth > 0) {
      const shape = cache.letters.get([k, s.textBold].join(), () => scope((keep) => {
        let shape = keep(keep(new CrossSection(skyline.outline)).scale(k))
        if (s.textBold > 0) shape = keep(shape.offset(s.textBold, 'Round'))
        return shape.simplify(0.01)
      }))

      letters = shape

      // Was beim Verkleinern um eine halbe Düse verschwindet, kann der Drucker nicht legen
      const opened = keep(keep(shape.offset(-s.nozzle / 2, 'Round')).offset(s.nozzle / 2, 'Round'))
      textTooThin = opened.area() < shape.area() * 0.95

      // Wand: hoch entlang `up`, Normale `out`. Zieht man die Buchstaben schräg nach oben
      // statt senkrecht aus der Wand, liegen ihre Unterkanten immer bei 45°.
      const up = [0, Math.sin(a), Math.cos(a)] as const
      const out = [0, -Math.cos(a), Math.sin(a)] as const
      const q = Math.SQRT1_2 * (Math.cos(a) + Math.sin(a))
      const pull = s.textSupportFree ? [0, -Math.SQRT1_2 / q, Math.SQRT1_2 / q] as const : out
      const climb = pull[1] * up[1] + pull[2] * up[2]

      const raised = s.text === 'raised'
      const below = raised ? EMBED : s.textDepth
      const above = raised ? s.textDepth : EMBED
      const shift = raised ? -climb * s.textDepth / 2 : climb * s.textDepth / 2
      const mid = [width / 2, (inset - grow) / 2, height / 2]
      const origin = [0, 1, 2].map(i => mid[i]! + (up[i]! * shift) - pull[i]! * below)
      const solid = keep(keep(shape.extrude(below + above)).transform([
        1, 0, 0, 0,
        up[0], up[1], up[2], 0,
        pull[0], pull[1], pull[2], 0,
        origin[0]!, origin[1]!, origin[2]!, 1,
      ]))
      if (raised) {
        // Sehr große Schrift darf weder unter das Druckbett noch über die Deckfläche ragen
        const text = keep(keep(solid.trimByPlane([0, 0, 1], 0)).trimByPlane([0, 0, -1], -height))
        solids.push(text)
        textBeyondFoot = Math.max(0, -grow - text.boundingBox().min[1])
      }
      else cutter = solid
    }

    let model = keep(Manifold.union(solids))
    if (cutter) model = keep(model.subtract(cutter))
    if (model.status() !== 'NoError' || model.isEmpty()) throw new SkylineError('build-failed')
    if (sample) model = keep(cutSample(wasm, model, skyline.parts, s, height, inset, letters))
    const { min, max } = model.boundingBox()
    model = keep(model.translate(-min[0], -min[1], -min[2]))

    const mesh = model.getMesh()
    const triangles = new Float32Array(mesh.triVerts.length * 3)
    mesh.triVerts.forEach((v, i) => {
      for (let j = 0; j < 3; j++) triangles[i * 3 + j] = mesh.vertProperties[v * mesh.numProp + j]!
    })
    return {
      sample,
      triangles,
      size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
      volume: model.volume() / 1000,
      overhang: steepest(triangles),
      textTooThin,
      textBeyondFoot,
    }
  })
}

/** So dick ist die Platte unter den Türmen des Teststücks, in mm */
const SAMPLE_PLATE = 2
/** So tief reicht der Schriftausschnitt oben hinter die Wand, in mm bei Originalgröße */
const SAMPLE_WALL = 4

/**
 * Schneidet die heikelsten Stellen unverändert aus dem fertigen Modell: die dünnsten Buchstaben
 * mit ihrem Stück Wand und den am freiesten stehenden Turm. Beide stehen nebeneinander auf dem Druckbett.
 */
function cutSample(
  { Manifold }: ManifoldToplevel, model: Manifold, { base, towers }: SkylineParts,
  s: Settings, height: number, inset: number, letters: CrossSection | undefined,
): Manifold {
  return scope((keep) => {
    const k = s.scale
    const cut = (from: [number, number, number], to: [number, number, number]) => {
      const box = keep(keep(Manifold.cube([to[0] - from[0], to[1] - from[1], to[2] - from[2]])).translate(from))
      const piece = keep(model.intersect(box))
      const { min, max } = piece.boundingBox()
      return { piece, min, max }
    }

    const span = towerSpan(towers, towers.map(t => towerTop(t, base, height, s)), height)
    // Knapp innerhalb der Felder bleiben, sonst blieben Splitter der Nachbartürme stehen
    const x = span.x.map((v, i) => (v - base.min[0]) * k + (i ? -0.06 : 0.06)) as [number, number]
    const y = span.y.map((v, i) => (v - base.min[1]) * k + (i ? -0.06 : 0.06)) as [number, number]
    // Auf einer Schichtgrenze schneiden, damit die Türme wie im ganzen Modell geschichtet werden
    const floor = Math.max(0, Math.floor((height - SAMPLE_PLATE) / s.layerHeight + 1e-6) * s.layerHeight)
    const tower = cut([x[0], y[0], floor], [x[1], y[1], height * 100])
    const pieces = [keep(tower.piece.translate(-tower.min[0], -tower.min[1], -tower.min[2]))]

    if (letters) {
      const center = (base.max[0] - base.min[0]) * k / 2
      const [from, to] = textSpan(letters, k)
      const wall = cut(
        [center + from, -height * 10, 0],
        [center + to, inset + SAMPLE_WALL * k, height],
      )
      pieces.push(keep(wall.piece.translate(-wall.max[0] - SAMPLE_GAP, -wall.min[1], -wall.min[2])))
    }
    return Manifold.union(pieces)
  })
}

function towerTop(t: Box, base: Box, height: number, s: Settings): number {
  const top = height + (t.max[2] - base.max[2]) * s.scale * s.towerScale
  if (!s.snapToLayer) return top
  const first = Math.ceil((height + 1e-6) / s.layerHeight)
  return Math.max(first, Math.round(top / s.layerHeight)) * s.layerHeight
}

/**
 * Zwei Türme, die sich nur an einer senkrechten Kante berühren, ergeben ein offenes Netz.
 * An diesen Stellen kommt ein 0,1 mm dünner Steg hinein.
 */
function cornerWelds(towers: Box[], tops: number[], height: number) {
  const key = (x: number, y: number) => `${Math.round(x * 100)},${Math.round(y * 100)}`
  // je Ecke die Höhen der vier angrenzenden Felder: links unten, rechts unten, links oben, rechts oben
  const corners = new Map<string, { x: number, y: number, tops: number[] }>()
  towers.forEach((t, i) => {
    const at = (x: number, y: number, slot: number) => {
      const id = key(x, y)
      if (!corners.has(id)) corners.set(id, { x, y, tops: [height, height, height, height] })
      corners.get(id)!.tops[slot] = tops[i]!
    }
    at(t.max[0], t.max[1], 0)
    at(t.min[0], t.max[1], 1)
    at(t.max[0], t.min[1], 2)
    at(t.min[0], t.min[1], 3)
  })
  const welds: { x: number, y: number, bottom: number, top: number }[] = []
  for (const { x, y, tops: [a, b, c, d] } of corners.values()) {
    for (const [p, q] of [[[a!, d!], [b!, c!]], [[b!, c!], [a!, d!]]] as const) {
      const top = Math.min(...p)
      // Der Steg steht auf dem niedrigeren Feld, sonst hinge er dort in der Luft
      if (top > Math.max(...q) + 1e-6) welds.push({ x, y, bottom: Math.min(...q), top })
    }
  }
  return welds
}

function steepest(tri: Float32Array): number {
  let worst = 0
  for (let t = 0; t < tri.length / 9; t++) {
    const top = Math.max(tri[t * 9 + 2]!, tri[t * 9 + 5]!, tri[t * 9 + 8]!)
    if (top < 0.01) continue // liegt auf dem Druckbett
    const nz = normal(tri, t)[2]
    if (nz < 0) worst = Math.max(worst, Math.asin(Math.min(1, -nz)) * 180 / Math.PI)
  }
  return worst
}
