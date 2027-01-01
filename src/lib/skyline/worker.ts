import Module from 'manifold-3d'
import wasmUrl from 'manifold-3d/manifold.wasm?url'
import type { Result } from './build'
import type { ErrorCode } from './error'
import type { Settings } from './settings'
import { createBuilder, prepare } from './build'
import { errorCode, SkylineError } from './error'
import { parseSkyline } from './parse'
import { readStl } from './stl'

export type Request = { id: number } & (
  | { type: 'load', buffer: ArrayBuffer }
  | { type: 'build', settings: Settings, sample: boolean }
)
export interface LoadInfo { size: [number, number, number], margin: number, baseHeight: number }
export type Reply = { id: number } & ({ ok: true, value: LoadInfo | Result } | { ok: false, error: ErrorCode })

const ready = Module({ locateFile: () => wasmUrl }).then((m) => { m.setup(); return m })
let builder: ReturnType<typeof createBuilder> | undefined

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  try {
    const wasm = await ready
    if (data.type === 'load') {
      const next = prepare(wasm, parseSkyline(readStl(data.buffer)))
      builder?.dispose()
      builder = createBuilder(wasm, next)
      const { base, size, margin } = next.parts
      reply({ id: data.id, ok: true, value: { size, margin, baseHeight: base.max[2] - base.min[2] } })
    }
    else {
      if (!builder) throw new SkylineError('unknown')
      const value = builder.build(data.settings, data.sample)
      reply({ id: data.id, ok: true, value }, [value.triangles.buffer])
    }
  }
  catch (e) {
    reply({ id: data.id, ok: false, error: errorCode(e) })
  }
}

function reply(message: Reply, transfer: Transferable[] = []) {
  self.postMessage(message, { transfer })
}
