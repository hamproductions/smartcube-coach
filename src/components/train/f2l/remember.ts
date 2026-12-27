function read(key: string) {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    return
  }
}

export function readChoice<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  const stored = read(key)
  return allowed.includes(stored as T) ? (stored as T) : fallback
}

export const writeChoice = (key: string, value: string) => write(key, value)
