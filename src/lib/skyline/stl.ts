import { SkylineError } from './error'

/** Liest ein binäres oder ASCII-STL als flache Liste: 9 Zahlen je Dreieck. */
export function readStl(buffer: ArrayBuffer): Float32Array {
  const view = new DataView(buffer)
  if (buffer.byteLength >= 84) {
    const count = view.getUint32(80, true)
    if (count > 0 && buffer.byteLength >= 84 + count * 50) {
      const out = new Float32Array(count * 9)
      for (let t = 0; t < count; t++) {
        for (let i = 0; i < 9; i++) out[t * 9 + i] = view.getFloat32(84 + t * 50 + 12 + i * 4, true)
      }
      return out
    }
  }
  const text = new TextDecoder().decode(buffer)
  const values: number[] = []
  for (const m of text.matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)) values.push(+m[1]!, +m[2]!, +m[3]!)
  if (!values.length || values.length % 9 || values.some(Number.isNaN)) throw new SkylineError('unreadable')
  return new Float32Array(values)
}

export function writeStl(triangles: Float32Array): ArrayBuffer {
  const count = triangles.length / 9
  const buffer = new ArrayBuffer(84 + count * 50)
  const view = new DataView(buffer)
  new TextEncoder().encodeInto('Skyline Print', new Uint8Array(buffer, 0, 80))
  view.setUint32(80, count, true)
  for (let t = 0; t < count; t++) {
    const at = 84 + t * 50
    const n = normal(triangles, t)
    for (let i = 0; i < 3; i++) view.setFloat32(at + i * 4, n[i]!, true)
    for (let i = 0; i < 9; i++) view.setFloat32(at + 12 + i * 4, triangles[t * 9 + i]!, true)
  }
  return buffer
}

/** Einheitsnormale eines Dreiecks, [0,0,0] bei entarteten Dreiecken. */
export function normal(tri: Float32Array, t: number): [number, number, number] {
  const o = t * 9
  const ux = tri[o + 3]! - tri[o]!, uy = tri[o + 4]! - tri[o + 1]!, uz = tri[o + 5]! - tri[o + 2]!
  const vx = tri[o + 6]! - tri[o]!, vy = tri[o + 7]! - tri[o + 1]!, vz = tri[o + 8]! - tri[o + 2]!
  const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
  const l = Math.hypot(x, y, z)
  return l ? [x / l, y / l, z / l] : [0, 0, 0]
}
