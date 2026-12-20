import { createServer } from 'node:http'
import { createReadStream, existsSync, readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { randomBytes } from 'node:crypto'
import { WebSocketServer } from 'ws'
import QRCode from 'qrcode'
import { roster, aliases } from '../packages/sim/content.ts'
const html = readFileSync('dist/index.html')
const env = process.env
function worker(script, enabled, limit) {
  let name = '',
    queue = [],
    running = false
  if (enabled) {
    const child = spawn(env.SKETCH_PYTHON, ['-u', 'services/' + script + '.py'], {
      stdio: ['pipe', 'pipe', 'inherit'],
      env: {
        ...env,
        SW_LABELS: JSON.stringify([...roster.map((s) => s.name.toLowerCase()), ...Object.keys(aliases)]),
      },
    })
    const run = () => {
      if (!running && queue.length && name) {
        running = true
        child.stdin.write(JSON.stringify(queue[0].data) + '\n')
      }
    }
    const stop = () => {
      name = ''
      for (const q of queue) q.resolve(null)
      queue = []
    }
    child.on('error', stop)
    child.on('exit', stop)
    child.stdin.on('error', stop)
    createInterface({ input: child.stdout }).on('line', (line) => {
      if (line.startsWith('ready:')) {
        name = line.slice(6)
        console.log(name, 'ready')
        return
      }
      if (!running) return
      try {
        const result = JSON.parse(line)
        queue.shift()?.resolve(result)
      } catch {
        queue.shift()?.resolve(null)
      }
      running = false
      run()
    })
    return {
      get name() {
        return name
      },
      request(data) {
        if (!name || queue.length >= limit) return null
        return new Promise((resolve) => {
          queue.push({ resolve, data })
          run()
        })
      },
    }
  }
  return { name: '', request: () => null }
}
const read = worker('animals', !!env.SKETCH_PYTHON, 6),
  paint = worker('paint', env.SKETCH_PAINT === '1', 3)
const valid = (ink) =>
  Array.isArray(ink) &&
  ink.length &&
  ink.length <= 100 &&
  ink.flat().length <= 5000 &&
  ink.every(
    (s) =>
      Array.isArray(s) &&
      s.length &&
      s.every(
        (p) => p && [p.x, p.y, p.t].every(Number.isFinite) && Math.max(Math.abs(p.x), Math.abs(p.y)) <= 512,
      ),
  )
const sameHost = (req) => !req.headers.origin || new URL(req.headers.origin).host === req.headers.host
const rooms = new Map()
const server = createServer(async (req, res) => {
  const json = (v, code = 200) => {
    res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' })
    res.end(JSON.stringify(v))
  }
  try {
    if (!sameHost(req)) return json(null, 403)
    const url = new URL(req.url, 'http://localhost')
    // Opt-in model downloads stay on loopback, including SSH port forwards.
    if (req.method === 'GET' && url.pathname.startsWith('/animal-model/')) {
      const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
      const asset = url.pathname.slice('/animal-model/'.length)
      const dir = 'reports/browser-runtime/node_modules/onnxruntime-web/dist/'
      const file =
        asset === 'animals.onnx'
          ? 'reports/animals/animals.onnx'
          : asset === 'reader.mjs'
            ? 'dist/reader.mjs'
            : [
                  'ort.webgpu.min.mjs',
                  'ort-wasm-simd-threaded.asyncify.mjs',
                  'ort-wasm-simd-threaded.asyncify.wasm',
                  'ort-wasm-simd-threaded.jsep.mjs',
                  'ort-wasm-simd-threaded.jsep.wasm',
                ].includes(asset)
              ? dir + asset
              : null
      if (!local || !file || !existsSync(file)) return json(null, 404)
      res.writeHead(200, {
        'content-type': asset.endsWith('.mjs')
          ? 'text/javascript'
          : asset.endsWith('.wasm')
            ? 'application/wasm'
            : 'application/octet-stream',
        'cache-control': 'private, no-cache',
      })
      createReadStream(file)
        .on('error', () => res.destroy())
        .pipe(res)
      return
    }
    if (url.pathname === '/health') return json({ recognizer: read.name, paint: paint.name })
    if (url.pathname === '/' && req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' })
      return res.end(html)
    }
    if (url.pathname === '/qr') {
      const code = url.searchParams.get('room')
      if (!rooms.has(code)) return json(null, 404)
      return json(
        await QRCode.toDataURL('http://' + req.headers.host + '/?join=' + code, { width: 250, margin: 2 }),
      )
    }
    if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') return json(null, 404)
    let raw = ''
    for await (const part of req) {
      raw += part
      if (raw.length > 420000) return json(null, 413)
    }
    const data = JSON.parse(raw)
    if (!valid(data.ink)) return json(null, 400)
    if (url.pathname === '/read') return json(await read.request(data.ink))
    if (url.pathname === '/paint' && roster.some((s) => s.name === data.name))
      return json(await paint.request({ name: data.name, ink: data.ink }))
    json(null, 404)
  } catch {
    json(null, 400)
  }
})
const ws = new WebSocketServer({ server, maxPayload: 420000 })
function send(sock, msg) {
  if (sock?.readyState === 1) sock.send(JSON.stringify(msg))
}
ws.on('connection', (sock, req) => {
  const code = new URL(req.url, 'http://localhost').searchParams.get('room')
  let room,
    side = -1
  if (!req.headers.origin || !sameHost(req)) return sock.close()
  if (!code) {
    if (rooms.size >= 20) return sock.close()
    const id = randomBytes(6).toString('hex')
    room = { id, host: sock, clients: [null, null], expires: Date.now() + 3600000 }
    rooms.set(id, room)
    send(sock, { id })
  } else {
    room = rooms.get(code)
    if (!room || room.expires < Date.now() || (side = room.clients.indexOf(null)) < 0) return sock.close()
    room.clients[side] = sock
    send(sock, { side })
    send(room.host, { side, connected: true })
  }
  let last = 0
  sock.on('message', (bytes) => {
    try {
      const msg = JSON.parse(bytes.toString())
      if (side < 0) {
        if ([0, 1].includes(msg.side)) send(room.clients[msg.side], msg)
      } else if (
        Date.now() - last > 300 &&
        valid(msg.ink) &&
        (msg.origin === undefined || (Number.isFinite(msg.origin) && msg.origin >= 0 && msg.origin <= 1)) &&
        Number.isFinite(msg.lane) &&
        msg.lane >= 0 &&
        msg.lane <= 2
      ) {
        last = Date.now()
        send(room.host, { ink: msg.ink, side, lane: msg.lane, origin: msg.origin })
      }
    } catch {}
  })
  sock.on('close', () => {
    if (side < 0) {
      rooms.delete(room.id)
      for (const c of room.clients) c?.close()
    } else {
      room.clients[side] = null
      send(room.host, { side, connected: false })
    }
  })
})
server.listen(Number(env.PORT || 8094), env.HOST || '0.0.0.0', () =>
  console.log('Sketch Wars listening', server.address()),
)
