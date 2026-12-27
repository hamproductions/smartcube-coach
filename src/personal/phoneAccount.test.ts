import 'fake-indexeddb/auto'
import { createHash } from 'node:crypto'
import { beforeEach, expect, it, vi } from 'vitest'
import type { Json } from '../personal-sync'
import type { SolveRecord } from '../domain/models'
import { clearDatabase, repositories } from '../storage/database'
import { collections } from './collections'
import { createPhoneAccount, PHONE_ADDRESS, type PhoneHost } from './phoneAccount'

const SERVER = 'https://account.test'
const solve = (id: string) => ({ id, sessionId: 'default', puzzle: '3x3x3', scramble: 'R', scrambleGenerator: 'test', startedAt: 1_000, endedAt: 12_420, penalty: 'none', analysisVersion: '7', rawEventIds: [], moves: ["R'"] }) as SolveRecord

let asked: URL | undefined
let opened: (address: string) => void
const posts: Array<{ address: string; body: Json; token?: string }> = []
let answers: (address: string, body: Json) => { status: number; body: Json }
const phone: PhoneHost = {
  deviceName: 'iPad',
  openBrowser: (address) => { asked = new URL(address) },
  onOpened: (listener) => { opened = listener },
  post: async (address, body, token) => { posts.push({ address, body, token }); return answers(address, body) }
}
const reload = vi.fn()
const account = () => createPhoneAccount({ app: 'smartcube-coach', server: SERVER, phone, collections, reload })
const settle = () => new Promise((resolve) => setTimeout(resolve, 30))

beforeEach(async () => {
  localStorage.clear()
  posts.length = 0
  asked = undefined
  reload.mockReset()
  answers = (address, body) => {
    if (!address.endsWith('/auth/token')) return { status: 401, body: null }
    const { code, code_verifier } = body as { code: string; code_verifier: string }
    const isRight = code === 'once' && createHash('sha256').update(code_verifier).digest('base64url') === asked?.searchParams.get('code_challenge')
    return isRight ? { status: 200, body: { token: 'secret-token' } } : { status: 400, body: null }
  }
  await clearDatabase()
})

it('asks nothing of the account before the owner connects', async () => {
  const start = vi.fn()
  expect(await account().open(start)).toBe(false)
  expect(start).not.toHaveBeenCalled()
  expect(posts).toEqual([])
})

it('signs in through the browser, and starts again with the account', async () => {
  const first = account()
  await first.open()
  await first.connect()
  expect(asked!.origin + asked!.pathname).toBe(`${SERVER}/auth/app`)
  expect(Object.fromEntries(asked!.searchParams)).toMatchObject({ app: 'smartcube-coach', redirect_uri: PHONE_ADDRESS, device_name: 'iPad' })
  opened(`${PHONE_ADDRESS}?code=once&state=${asked!.searchParams.get('state')}`)
  await settle()
  expect(reload).toHaveBeenCalledOnce()
  expect(first.isConnected()).toBe(true)
  opened(`${PHONE_ADDRESS}?code=once&state=${asked!.searchParams.get('state')}`)
  await settle()
  expect(reload).toHaveBeenCalledOnce()

  await repositories.solves.put(solve('mine'))
  answers = () => { throw new TypeError('offline') }
  posts.length = 0
  const next = account()
  await next.open()
  await vi.waitFor(() => expect(posts.length).toBeGreaterThan(0))
  expect(posts[0].address).toContain(`${SERVER}/api/personal/sync/smartcube-coach/`)
  expect(posts[0].token).toBe('secret-token')
  expect((await repositories.solves.all()).map(({ id }) => id)).toEqual(['mine'])
})

it('ignores an answer it did not ask for, a wrong code and other addresses', async () => {
  const mine = account()
  await mine.open()
  opened(`${PHONE_ADDRESS}?code=once&state=stranger`)
  await mine.connect()
  const state = asked!.searchParams.get('state')
  opened(`${PHONE_ADDRESS}?code=once&state=other`)
  opened(`smartcube-coach://elsewhere?code=once&state=${state}`)
  opened(`${PHONE_ADDRESS}?code=wrong&state=${state}`)
  await settle()
  expect(mine.isConnected()).toBe(false)
  expect(reload).not.toHaveBeenCalled()
  expect(mine.problem()).toMatch(/did not work/)
})

it('says so when the account cannot be reached, until the next try', async () => {
  const mine = account()
  await mine.open()
  await mine.connect()
  answers = () => { throw new TypeError('offline') }
  opened(`${PHONE_ADDRESS}?code=once&state=${asked!.searchParams.get('state')}`)
  await settle()
  expect(mine.isConnected()).toBe(false)
  expect(mine.problem()).toMatch(/cannot be reached/)
  await mine.connect()
  expect(mine.problem()).toBeUndefined()
})

it('offers to connect again after the device was signed out', async () => {
  const first = account()
  await first.open()
  await first.connect()
  opened(`${PHONE_ADDRESS}?code=once&state=${asked!.searchParams.get('state')}`)
  await settle()
  const next = account()
  await next.open()
  await vi.waitFor(() => expect(next.isConnected()).toBe(false))
})
