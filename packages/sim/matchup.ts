import { Game } from './game.ts'
export function fight(left: number, right: number, habitat: number, q = 0.5, opponentQuality = 0.5) {
  const game = new Game('Battle', habitat)
  ;[left, right].forEach((species, side) =>
    game.submit({ species, side, lane: 1, seq: 0, quality: side ? opponentQuality : q, anatomy: 0 }),
  )
  while (game.units.length === 2 && game.tick < 1800) {
    game.step()
    game.events.length = 0
  }
  return {
    side: game.units.length === 2 ? 3 : (game.units[0]?.side ?? 2),
    ticks: game.tick,
    log: game.log,
    hp: game.units[0]?.hp ?? 0,
  }
}
