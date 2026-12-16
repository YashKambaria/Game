// Run after vaults.py. Keep exact positions for the Rapier mesh, with a local decoder.
import { readFileSync, writeFileSync } from 'node:fs'
import { MeshoptEncoder } from 'meshoptimizer'
import assert from 'node:assert/strict'
await MeshoptEncoder.ready
const path = 'public/environment/secrets.glb'
const file = readFileSync(path)
const end = 20 + file.readUInt32LE(12)
const json = JSON.parse(file.toString('utf8', 20, end))
const ext = 'EXT_meshopt_compression'
assert(!json.extensionsRequired?.includes(ext))
const data = []
let offset = 0
for (const [i, view] of json.bufferViews.entries()) {
  const accessors = json.accessors.filter((a) => a.bufferView === i)
  assert.equal(accessors.length, 1)
  const { count } = accessors[0]
  const byteStride = view.byteLength / count
  const mode = view.target === 34963 ? 'TRIANGLES' : 'ATTRIBUTES'
  const start = end + 8 + (view.byteOffset ?? 0)
  const compressed = MeshoptEncoder.encodeGltfBuffer(
    file.subarray(start, start + view.byteLength),
    count,
    byteStride,
    mode,
  )
  view.buffer = 1
  view.extensions = {
    [ext]: {
      buffer: 0,
      byteOffset: offset,
      byteLength: compressed.length,
      byteStride,
      count,
      mode,
    },
  }
  const pad = Buffer.alloc((4 - (compressed.length % 4)) % 4)
  data.push(compressed, pad)
  offset += compressed.length + pad.length
}
json.buffers = [
  { byteLength: offset },
  { ...json.buffers[0], extensions: { [ext]: { fallback: true } } },
]
for (const k of ['extensionsUsed', 'extensionsRequired']) json[k] = [...(json[k] ?? []), ext]
const meta = Buffer.from(JSON.stringify(json))
const header = Buffer.alloc(20 + Math.ceil(meta.length / 4) * 4 + 8, 32)
file.copy(header, 0, 0, 20)
header.writeUInt32LE(header.length + offset, 8)
header.writeUInt32LE(header.length - 28, 12)
meta.copy(header, 20)
header.writeUInt32LE(offset, header.length - 8)
header.writeUInt32LE(0x004e4942, header.length - 4)
writeFileSync(path, Buffer.concat([header, ...data]))
