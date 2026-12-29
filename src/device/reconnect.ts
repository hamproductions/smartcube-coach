const DROP_WINDOW_MS = 30_000
const USUAL_DROPS = 3
const LONGEST_DELAY_MS = 5000

export function recordDrop(previous: number[], now: number) {
  return [...previous.filter((time) => now - time < DROP_WINDOW_MS), now]
}

/** The cube is always looked for again. Dropping over and over only changes what is said about it. */
export function dropStatus(drops: number[]) {
  return drops.length <= USUAL_DROPS
    ? 'Your cube is asleep or out of range. Turn a side to reconnect.'
    : 'Your cube keeps losing its connection. Check its battery.'
}

export function reconnectDelayMs(drops: number[]) {
  return Math.min(LONGEST_DELAY_MS, 400 * Math.max(1, drops.length))
}
