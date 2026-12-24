const levels = import.meta.glob<string>('../../../levels/clockwork/*.json', {
  query: '?raw', import: 'default', eager: true,
})

export const chapters = ['First Steps', 'The Foundry', 'Patrols', 'The Orrery']
export const clockwork = Object.keys(levels).sort().map((path, index) => ({
  number: index + 1,
  title: JSON.parse(levels[path]).title as string,
  source: levels[path],
}))

const progressKey = 'hypercc.clockwork.v1'

export function readClears(): Set<number> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(progressKey) ?? '[]')
    if (Array.isArray(saved)) {
      return new Set(saved.filter(n => Number.isInteger(n) && n >= 1 && n <= clockwork.length))
    }
  } catch { /* Storage may be disabled or the save malformed. */ }
  return new Set()
}

export function saveClears(clears: Set<number>) {
  try {
    localStorage.setItem(progressKey, JSON.stringify([...clears]))
  } catch { /* In-memory progress still works in private browsing. */ }
}
