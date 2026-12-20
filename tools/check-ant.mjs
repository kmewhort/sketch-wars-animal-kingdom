// Independent synthetic three-segment ant, plus controls for premature guesses.
import assert from 'node:assert/strict'
let t = 0
const path = (ps) => ps.map(([x, y]) => ({ x, y, t: (t += 18) }))
const oval = (x, r) =>
  path(
    Array.from({ length: 35 }, (_, i) => [
      x + r * Math.cos((i * Math.PI) / 17),
      115 + r * 0.85 * Math.sin((i * Math.PI) / 17),
    ]),
  )
const ink = [oval(66, 32), oval(120, 22), oval(170, 28)]
for (const x of [72, 115, 157])
  for (const d of [-1, 1])
    ink.push(
      path([
        [x, 132],
        [x + 12 * d, 150],
        [x + 19 * d, 179],
      ]),
    )
for (const d of [-1, 1])
  ink.push(
    path([
      [170, 92],
      [170 + d * 11, 70],
      [170 + d * 26, 58],
    ]),
  )
for (const [n, lines] of [
  [1, ink],
  [2, ink.slice(0, 3)],
  [
    3,
    [
      path([
        [2, 5],
        [60, 90],
      ]),
    ],
  ],
  [
    4,
    [
      path(
        Array.from({ length: 120 }, (_, i) => [90 + 70 * Math.sin(i * 0.91), 90 + 70 * Math.cos(i * 0.47)]),
      ),
    ],
  ],
]) {
  const r = await fetch((process.env.MODEL_URL || 'http://127.0.0.1:8094') + '/read', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ink: lines }),
  })
  const rows = await r.json()
  console.log(n, rows)
  if (n === 1) {
    assert.equal(rows[0]?.[0], 'ant')
    assert.ok(rows[0][1] >= 0.22)
  } else assert.deepEqual(rows, [])
}
