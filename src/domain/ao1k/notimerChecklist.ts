/**
 * Ported from Ao1K/Ao1K_site (https://github.com/Ao1K/Ao1K_site).
 * Source: composables/notimer/db.tsx, composables/notimer/dbUtils.tsx,
 * app/notimer/page.tsx (deriveChecksFromLastSolve, createNextChecks,
 * isAllUnchecked, parseDbChecks, saveLatestChecks logic).
 *
 * MIT License
 * Copyright (c) 2025 Ao1K
 *
 * Adaptation notes: the original stores solves/checks/templates in a
 * dedicated Dexie database with autoincrement numeric ids, and derives
 * "previous solve" by walking id-1, id-2, ... This project keys every
 * record with a string id (see src/domain/models.ts) and has no
 * autoincrement primitive, so this port keeps a monotonic `sequence`
 * field to reproduce the same "walk to the nearest earlier/later solve"
 * behaviour, and expresses persistence through the NotimerChecklistStore
 * interface below instead of writing to src/storage/database.ts, which
 * this module does not own. See the storage-need comment at the bottom
 * of this file for exactly what an owner of that file must add.
 */

export type ChecklistLocation = 'pre' | 'post'

export type ChecklistItem = {
  id: string
  checked: boolean
  text: string
  templateId: string
  location: ChecklistLocation
}

export type NotimerSolveModifier = 'OK' | '+2' | 'DNF'

export type NotimerSolveRecord = {
  id: string
  sequence: number
  scramble: string
  puzzleType: '3x3x3'
  solveDateTime: number
  solveResult: number
  solveModifier: NotimerSolveModifier
  comment: string | null
  /** Its list was stored as it stood, also when it was empty. */
  hasList?: true
}

export type NotimerCheckRecord = {
  id: string
  notimerSolveId: string
  checkTemplateId: string
  checked: boolean
  location: ChecklistLocation
}

export type NotimerCheckTemplateRecord = {
  id: string
  text: string
}

/**
 * Storage contract this domain module depends on. The owner of
 * src/storage/database.ts implements this against IndexedDB (three new
 * object stores, see the bottom of this file); tests can implement it
 * in-memory (see notimerChecklist.test.ts pattern in this project's
 * other domain tests).
 */
export interface NotimerChecklistStore {
  getSolve(id: string): Promise<NotimerSolveRecord | undefined>
  getLastSolve(): Promise<NotimerSolveRecord | undefined>
  getPreviousSolve(beforeSequence: number): Promise<NotimerSolveRecord | undefined>
  getNextSolve(afterSequence: number): Promise<NotimerSolveRecord | undefined>
  putSolve(solve: NotimerSolveRecord): Promise<void>
  getChecksForSolve(solveId: string): Promise<NotimerCheckRecord[]>
  addCheck(check: NotimerCheckRecord): Promise<void>
  updateCheck(check: NotimerCheckRecord): Promise<void>
  deleteCheck(id: string): Promise<void>
  /** All checks of a solve in one step, so a closed window never leaves half a list. */
  replaceChecks(solveId: string, checks: NotimerCheckRecord[]): Promise<void>
  getCheckTemplateById(id: string): Promise<NotimerCheckTemplateRecord | undefined>
  getCheckTemplateByText(text: string): Promise<NotimerCheckTemplateRecord | undefined>
  putCheckTemplate(template: NotimerCheckTemplateRecord): Promise<void>
  nextId(): string
}

const MAX_CHECK_TEXT_LENGTH = 500

/**
 * Ported from NoTimeSolveBox.tsx sanitizeConf. The original used
 * `sanitize-html`, which is not a dependency of this project; this
 * reimplements the same allow-list (b, i, u, br, div) with a small regex
 * pass instead of adding a new dependency.
 */
export function sanitizeChecklistText(html: string): string {
  const allowed = new Set(['b', 'i', 'u', 'br', 'div'])
  const withoutScripts = html.replace(/<(script|style|textarea|option|xmp)[^>]*>[\s\S]*?<\/\1>/gi, '')
  const stripped = withoutScripts.replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (match, tag: string) => {
    const lower = tag.toLowerCase()
    if (!allowed.has(lower)) return ''
    return match.startsWith('</') ? `</${lower}>` : `<${lower}>`
  })
  return stripped.slice(0, MAX_CHECK_TEXT_LENGTH)
}

export function filterByLocation(items: ChecklistItem[], location: ChecklistLocation): ChecklistItem[] {
  return items.filter((item) => item.location === location)
}

export function isAllUnchecked(items: ChecklistItem[]): boolean {
  return items.every((item) => !item.checked)
}

export function toggleChecklistItem(items: ChecklistItem[], id: string): ChecklistItem[] {
  return items.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item))
}

export function updateChecklistItemText(items: ChecklistItem[], id: string, text: string): ChecklistItem[] {
  const sanitized = sanitizeChecklistText(text)
  return items.map((item) => (item.id === id ? { ...item, text: sanitized } : item))
}

export function removeChecklistItem(items: ChecklistItem[], id: string): ChecklistItem[] {
  return items.filter((item) => item.id !== id)
}

export function addChecklistItem(
  items: ChecklistItem[],
  location: ChecklistLocation,
  makeId: () => string
): ChecklistItem[] {
  const newItem: ChecklistItem = { id: makeId(), checked: false, text: '', templateId: makeId(), location }
  return [...items, newItem]
}

/**
 * Ported from app/notimer/page.tsx: deriveChecksFromLastSolve /
 * createNextChecks. A new untimed-practice solve inherits the previous
 * solve's checklist items, unchecked, with fresh ids — the "state
 * inherited from the previous solve" behaviour the task calls out.
 */
export function deriveNextChecklist(previousItems: ChecklistItem[], makeId: () => string): ChecklistItem[] {
  return previousItems.map((item) => ({ ...item, id: makeId(), checked: false }))
}

async function resolveTemplate(
  store: NotimerChecklistStore,
  text: string
): Promise<NotimerCheckTemplateRecord> {
  const existing = await store.getCheckTemplateByText(text)
  if (existing) return existing
  const template: NotimerCheckTemplateRecord = { id: store.nextId(), text }
  await store.putCheckTemplate(template)
  return template
}

/**
 * Ported from dbUtils.tsx parseDbChecks (via app/notimer/page.tsx). Joins
 * check rows to their template text.
 */
export async function parseChecklistItems(
  store: NotimerChecklistStore,
  checks: NotimerCheckRecord[]
): Promise<ChecklistItem[]> {
  const items: ChecklistItem[] = []
  for (const check of checks) {
    const template = await store.getCheckTemplateById(check.checkTemplateId)
    items.push({
      id: check.id,
      checked: check.checked,
      text: template?.text ?? '',
      templateId: check.checkTemplateId,
      location: check.location
    })
  }
  return items
}

const isBlank = (text: string) => !text.replace(/<[^>]*>|&nbsp;/g, '').trim()

/**
 * Ported from app/notimer/page.tsx saveLatestChecks, which only ever adds. Here the stored list becomes exactly the one on the
 * page, in its order: what was deleted or renamed is gone, and an item nobody has written anything in yet is not stored. Templates
 * are shared by text, so the same text may stand once before and once after the solve.
 */
export async function persistChecklist(store: NotimerChecklistStore, solveId: string, items: ChecklistItem[]): Promise<void> {
  const existing = await store.getChecksForSolve(solveId)
  const checks: NotimerCheckRecord[] = []
  for (const item of items) {
    if (isBlank(item.text)) continue
    const template = await resolveTemplate(store, item.text)
    const isSame = (check: NotimerCheckRecord) => check.checkTemplateId === template.id && check.location === item.location
    if (checks.some(isSame)) continue
    checks.push({ id: existing.find(isSame)?.id ?? store.nextId(), notimerSolveId: solveId, checkTemplateId: template.id, checked: item.checked, location: item.location })
  }
  await store.replaceChecks(solveId, checks)
}

/**
 * The checklist of a solve, or the one it takes over from the solves before it, unticked. After app/notimer/page.tsx createCardData.
 * Solves from before the list was kept with each of them have none, so the way back goes on to the last one that has.
 */
export async function loadOrDeriveChecklist(store: NotimerChecklistStore, solveId: string): Promise<ChecklistItem[]> {
  const written = async (id: string) => (await parseChecklistItems(store, await store.getChecksForSolve(id))).filter(({ text }) => !isBlank(text))
  const own = await written(solveId)
  // An empty list that was kept is one the solver has emptied.
  if (own.length > 0 || (await store.getSolve(solveId))?.hasList) return own
  for (let solve = await store.getLastSolve(); solve; solve = await store.getPreviousSolve(solve.sequence)) {
    const items = await written(solve.id)
    if (items.length > 0 || solve.hasList) return deriveNextChecklist(items, () => store.nextId())
  }
  return []
}

/*
 * STORAGE NEED for whoever owns src/storage/database.ts:
 *
 * Add three object stores to SmartCubeCoachDatabase, bump the schema
 * version, and add an upgrade branch:
 *
 *   notimerSolves: { key: string; value: NotimerSolveRecord; indexes: { 'by-sequence': number } }
 *   notimerChecks: { key: string; value: NotimerCheckRecord; indexes: { 'by-solve': string } }
 *   notimerCheckTemplates: { key: string; value: NotimerCheckTemplateRecord; indexes: { 'by-text': string } }
 *
 *   const notimerSolves = database.createObjectStore('notimerSolves', { keyPath: 'id' })
 *   notimerSolves.createIndex('by-sequence', 'sequence')
 *   const notimerChecks = database.createObjectStore('notimerChecks', { keyPath: 'id' })
 *   notimerChecks.createIndex('by-solve', 'notimerSolveId')
 *   const notimerCheckTemplates = database.createObjectStore('notimerCheckTemplates', { keyPath: 'id' })
 *   notimerCheckTemplates.createIndex('by-text', 'text')
 *
 * Then export a NotimerChecklistStore implementation (src/storage/ao1kNotimerStore.ts
 * or similar) backed by `store<T>()` the same way `repositories.settings` is
 * built, plus getPreviousSolve/getNextSolve walking the by-sequence index,
 * and getLastSolve via `.orderBy('by-sequence').last()`-equivalent idb call.
 */
