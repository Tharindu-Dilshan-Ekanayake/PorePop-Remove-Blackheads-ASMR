/**
 * The downloads of scripts/build-face.mjs, each once. Apart from load.js because the page asks for
 * them before the 3D code has come in: side by side they take half the time on a slow connection.
 */
const cache = new Map()

export function file(name) {
  if (!cache.has(name)) {
    const job = fetch(`${import.meta.env.BASE_URL}face/${name}.bin`).then((r) => {
      if (!r.ok) throw new Error(`face/${name}.bin: ${r.status}`)
      return r.arrayBuffer()
    })
    // A download that failed may be tried again.
    job.catch(() => cache.delete(name))
    cache.set(name, job)
  }
  return cache.get(name)
}
