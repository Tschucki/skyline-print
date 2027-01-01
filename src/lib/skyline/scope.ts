/** Räumt WASM-Objekte am Ende eines Laufs auf. */
export function scope<T>(run: (keep: <O extends { delete(): void }>(o: O) => O) => T): T {
  const kept: { delete(): void }[] = []
  try {
    return run((o) => { kept.push(o); return o })
  }
  finally {
    for (const o of kept) o.delete()
  }
}
