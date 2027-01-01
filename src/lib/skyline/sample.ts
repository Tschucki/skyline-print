import type { CrossSection } from 'manifold-3d'
import type { Box } from './parse'
import { scope } from './scope'

/** So breit darf der Schriftausschnitt werden, in mm bei Originalgröße */
const TEXT_WIDTH = 22
/** Rand neben den Buchstaben, in mm bei Originalgröße */
const TEXT_MARGIN = 1.5
/** Kantenlänge des Turmausschnitts in Feldern */
const CELLS = 5

/**
 * Halbe Breite des dünnsten Strichs. Fährt ein Kreis mit Radius r die Form von innen ab,
 * bleiben dünnere Striche übrig. Kleine Reste in spitzen Ecken zählen nicht.
 */
function thinnest(shape: CrossSection): number {
  let low = 0, high = 4
  while (high - low > 0.02) {
    const r = (low + high) / 2
    const tooThin = scope((keep) => {
      const opened = keep(keep(shape.offset(-r, 'Round')).offset(r, 'Round'))
      return keep(shape.subtract(opened)).decompose().map(keep).some(p => p.area() > 4 * r * r)
    })
    if (tooThin) high = r
    else low = r
  }
  return high
}

/** Bereich um den dünnsten Buchstaben samt Nachbarn. Es werden nur ganze Buchstaben genommen. */
export function textSpan(shape: CrossSection, scale: number): [number, number] {
  return scope((keep) => {
    const parts = shape.decompose().map(keep)
      .map((shape) => { const { min, max } = shape.bounds(); return { from: min[0]!, to: max[0]!, thin: thinnest(shape) } })
      .sort((a, b) => a.from - b.from)
    // Was übereinandersteht, gehört zusammen, etwa das i und sein Punkt
    const letters: typeof parts = []
    for (const p of parts) {
      const last = letters.at(-1)
      if (last && p.from < last.to) {
        last.to = Math.max(last.to, p.to)
        last.thin = Math.min(last.thin, p.thin)
      }
      else letters.push(p)
    }
    let first = letters.reduce((best, l, i) => l.thin < letters[best]!.thin ? i : best, 0)
    let last = first
    for (;;) {
      const next = [first - 1, last + 1]
        .filter(i => letters[i] && Math.max(letters[last]!.to, letters[i].to) - Math.min(letters[first]!.from, letters[i].from) <= TEXT_WIDTH * scale)
        .sort((a, b) => letters[a]!.thin - letters[b]!.thin)[0]
      if (next === undefined) break
      first = Math.min(first, next)
      last = Math.max(last, next)
    }
    // Zum nächsten Buchstaben hin nur bis zur Mitte der Lücke, sonst wäre er angeschnitten
    const { from } = letters[first]!, { to } = letters[last]!
    const before = letters[first - 1] ? (from - letters[first - 1]!.to) / 2 : Infinity
    const after = letters[last + 1] ? (letters[last + 1]!.from - to) / 2 : Infinity
    return [from - Math.min(TEXT_MARGIN * scale, before), to + Math.min(TEXT_MARGIN * scale, after)]
  })
}

/** Ausschnitt um den Turm, der am weitesten ohne Halt über seine Nachbarn ragt, in Maßen der Originaldatei. */
export function towerSpan(towers: Box[], tops: number[], ground: number): { x: [number, number], y: [number, number] } {
  const key = (x: number, y: number) => `${Math.round(x * 100)},${Math.round(y * 100)}`
  const top = new Map(towers.map((t, i) => [key(t.min[0], t.min[1]), tops[i]!]))
  const cell = towers[0]!.max[0] - towers[0]!.min[0]
  let tallest = 0, most = -Infinity
  towers.forEach(({ min: [x, y] }, i) => {
    const support = Math.max(ground, ...[[cell, 0], [-cell, 0], [0, cell], [0, -cell]]
      .map(([dx, dy]) => top.get(key(x + dx!, y + dy!)) ?? ground))
    if (tops[i]! - support > most) { most = tops[i]! - support; tallest = i }
  })
  const range = (axis: 0 | 1): [number, number] => {
    const from = towers.reduce((v, t) => Math.min(v, t.min[axis]), Infinity)
    const to = towers.reduce((v, t) => Math.max(v, t.max[axis]), -Infinity)
    // Am Rand rückt der Ausschnitt nach innen, statt kleiner zu werden
    const start = Math.max(from, Math.min(towers[tallest]!.min[axis] - (CELLS - 1) / 2 * cell, to - CELLS * cell))
    return [start, Math.min(to, start + CELLS * cell)]
  }
  return { x: range(0), y: range(1) }
}
