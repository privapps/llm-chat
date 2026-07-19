export function getElapsedSeconds(startedAt, now = Date.now()) {
  const elapsed = Number(now) - Number(startedAt)

  if (!Number.isFinite(elapsed) || elapsed <= 0) {
    return 0
  }

  return Math.floor(elapsed / 1000)
}
