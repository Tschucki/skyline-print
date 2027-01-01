import { SkylineError } from './error'

type Vec3 = [number, number, number]
export interface Box { min: Vec3, max: Vec3 }

/**
 * Eine Skyline aus `gh skyline` besteht nur aus Quadern zu je 12 Dreiecken:
 * ein Podium, ein Turm je Tag mit Beiträgen und für Schrift und Logo ein Klötzchen je Pixel,
 * das vorn aus dem Podium ragt.
 */
export interface SkylineParts {
  base: Box
  towers: Box[]
  /** Pixel von Schrift und Logo */
  pixels: Box[]
  /** Gesamtmaß der Originaldatei samt vorstehender Schrift, so wie ein Slicer es anzeigt */
  size: Vec3
  /** Kleinster Abstand der Türme zum Rand des Podiums */
  margin: number
}

export function parseSkyline(tri: Float32Array): SkylineParts {
  if (!tri.length || tri.length % 108) throw new SkylineError('not-a-skyline')
  const boxes: Box[] = []
  for (let o = 0; o < tri.length; o += 108) {
    const min: Vec3 = [Infinity, Infinity, Infinity]
    const max: Vec3 = [-Infinity, -Infinity, -Infinity]
    for (let i = 0; i < 108; i++) {
      const v = tri[o + i]!, a = i % 3
      if (v < min[a]!) min[a] = v
      if (v > max[a]!) max[a] = v
    }
    // Jede Ecke eines Quaders liegt auf dessen Hülle
    for (let i = 0; i < 108; i++) {
      const v = tri[o + i]!, a = i % 3
      if (Math.min(v - min[a]!, max[a]! - v) > 1e-3) throw new SkylineError('not-a-skyline')
    }
    boxes.push({ min, max })
  }

  const volume = (b: Box) => (b.max[0] - b.min[0]) * (b.max[1] - b.min[1]) * (b.max[2] - b.min[2])
  const base = boxes.reduce((a, b) => volume(b) > volume(a) ? b : a)
  const towers: Box[] = []
  const pixels: Box[] = []
  for (const b of boxes) {
    if (b === base) continue
    if (b.min[1] < base.min[1] - 1e-3) pixels.push(b)
    else if (Math.abs(b.min[2] - base.max[2]) < 1e-2) towers.push(b)
    else throw new SkylineError('not-a-skyline')
  }
  if (!towers.length) throw new SkylineError('not-a-skyline')

  const margin = Math.min(...towers.flatMap(t => [
    t.min[0] - base.min[0], base.max[0] - t.max[0],
    t.min[1] - base.min[1], base.max[1] - t.max[1],
  ]))
  const size = [0, 1, 2].map(a =>
    boxes.reduce((v, b) => Math.max(v, b.max[a]!), -Infinity) - boxes.reduce((v, b) => Math.min(v, b.min[a]!), Infinity),
  ) as Vec3
  return { base, towers, pixels, size, margin }
}
