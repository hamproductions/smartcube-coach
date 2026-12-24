import { isLocalRequest } from './coachSession'

export const HISTORY_PATH = '/api/history/acubemy'

const PRIVATE_FIELDS = ['gyro_data', 'device_name', 'solution', 'move_times']
let cached: string | undefined

const historyFile = () => Bun.file(Bun.env.ACUBEMY_EXPORT ?? new URL('../data/acubemy/raw/export-all.json', import.meta.url).pathname)

export async function handleHistory(request: Request, peer: string | undefined) {
  const reply = (body: string, status: number) => new Response(body, { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
  if (!isLocalRequest(request, peer)) return reply('{"error":"Local requests only"}', 403)
  if (request.method !== 'GET') return reply('{"error":"Method not allowed"}', 405)
  if (cached === undefined) {
    const file = historyFile()
    if (!(await file.exists())) return reply('{"error":"No local history"}', 404)
    const parsed = await file.json()
    const rows = (Array.isArray(parsed) ? parsed : Object.values(parsed).find(Array.isArray) ?? []) as Array<Record<string, unknown>>
    cached = JSON.stringify(rows.map((row) => Object.fromEntries(Object.entries(row).filter(([key]) => !PRIVATE_FIELDS.includes(key)))))
  }
  return reply(cached, 200)
}
