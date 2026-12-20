import { createHash, randomUUID } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import { mkdir, rename, rm } from 'node:fs/promises'
import { dirname } from 'node:path'
import { pipeline } from 'node:stream/promises'

const revision = 'd42052ff955997f98296c629dac72abd7a03804f'
const base = 'https://huggingface.co/kmewhort/sketch-wars-animal-kingdom/resolve/' + revision
const sets = {
  torch: [
    ['models/sketchnet.pt', 'adaa1c9c167354b3d33a9330f9206927d24d251ec28cc30c6211840b74c9331d'],
    ['models/animals.pt', '2a63c0ccff81d1660951b6f850933a8fc4e89c53214ad61f0f3748cbc81d616f'],
  ],
  browser: [
    ['reports/animals/animals.onnx', '1e703979f02d1280f46fe6492ecb56623ff8aad1739ba9f3b1006607f5566c88'],
  ],
  legacy: [['models/vocab.npz', 'b2c8db0a6cfef97e108ca68aea8f4680a614e8bc060a8004c5b440203d7ce592']],
}
async function digest(path) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest('hex')
}
const name = process.argv[2] ?? 'torch'
if (!Object.hasOwn(sets, name)) throw Error('Choose torch, browser or legacy')
for (const [path, expected] of sets[name]) {
  const old = await digest(path).catch((e) => {
    if (e.code !== 'ENOENT') throw e
  })
  if (old === expected) {
    console.log('Verified', path)
    continue
  }
  if (old) throw Error('Move the existing file before replacing it: ' + path)
  await mkdir(dirname(path), { recursive: true })
  const temp = path + '.' + randomUUID() + '.local'
  try {
    console.log('Downloading', path)
    const response = await fetch(base + '/' + path.split('/').at(-1))
    if (!response.ok) throw Error('Download failed with HTTP ' + response.status)
    await pipeline(response.body, createWriteStream(temp, { flags: 'wx' }))
    if ((await digest(temp)) !== expected) throw Error('Checksum mismatch for ' + path)
    await rename(temp, path)
    console.log('Verified', path)
  } finally {
    await rm(temp, { force: true })
  }
}
