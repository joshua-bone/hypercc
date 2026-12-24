export function progressAt(nowMs: number, startedMs: number, durationMs: number) {
  return Math.min(1, Math.max(0, (nowMs - startedMs) / durationMs))
}

export function reducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}
