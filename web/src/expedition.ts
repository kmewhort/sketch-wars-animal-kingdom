import { chapters } from '../../packages/sim/content.ts'

const ids = chapters.map((_, i) => i)

export class Expedition {
  readonly cleared: Set<number>
  constructor(saved: unknown = 0) {
    // Older saves counted consecutive wins from chapter one.
    this.cleared = new Set(
      ids.filter((i) =>
        Array.isArray(saved)
          ? saved.includes(i)
          : typeof saved === 'number' && Number.isInteger(saved) && i < saved,
      ),
    )
  }

  get open() {
    return ids.filter((i) => !this.cleared.has(i)).slice(0, 3)
  }

  next(after: number) {
    const open = this.open
    return open.find((i) => i > after) ?? open[0]
  }
}
