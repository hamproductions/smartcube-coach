import { readFileSync, writeFileSync } from 'node:fs'
import { cube3x3x3 } from 'cubing/puzzles'
import { GanGen4CubeEncrypter } from '../../../node_modules/smartcube-web-bluetooth/src/gan-cube-encrypter'
import { GAN_ENCRYPTION_KEYS } from '../../../node_modules/smartcube-web-bluetooth/src/gan-cube-definitions'
import { macStringToSaltOrThrow } from '../../../node_modules/smartcube-web-bluetooth/src/gan-mac-salt'
import { TurnDecoder } from './decoder'

const LOOPS = 18
const MARGIN_MS = 300
const SCRAMBLE_TURNS = 10
const MOVE = 0x01
const FACE_D = 0x01
/** The recorded turns end on a solved cube. The last turn of each round becomes D so the app sees one long solve. */
const REPLACED_TURN = 'D'
const FACELETS = 0xed

const source = 'node_modules/smartcube-web-bluetooth/captures/fixture_GANi4_A26E_gan-gen4_2026-04-14T11-38-02.json'
const capture = JSON.parse(readFileSync(new URL(`../../../${source}`, import.meta.url), 'utf8'))
const notifications = capture.traffic.filter((entry: { op: string }) => entry.op === 'notify') as Array<{ t: number; data: string; service: string; characteristic: string }>
const recorded = capture.events.flatMap((entry: { event: { type: string; move: string } }) => entry.event.type === 'MOVE' ? [entry.event.move] : []) as string[]
const key = GAN_ENCRYPTION_KEYS[0]
const encrypter = new GanGen4CubeEncrypter(new Uint8Array(key.key), new Uint8Array(key.iv), macStringToSaltOrThrow(capture.device.mac))

const plain = notifications.map((entry) => ({ t: entry.t - notifications[0].t, bytes: encrypter.decrypt(Uint8Array.from(Buffer.from(entry.data, 'hex'))) }))
const turning = plain.filter((packet) => packet.bytes[0] === MOVE)
const from = turning[0].t - MARGIN_MS
const to = turning.at(-1)!.t + MARGIN_MS
const lead = plain.filter((packet) => packet.t < from)
const loop = plain.filter((packet) => packet.t >= from && packet.t <= to)

function renumbered(bytes: Uint8Array, turnsBefore: number, msBefore: number, last: boolean) {
  const next = new Uint8Array(bytes)
  const view = new DataView(next.buffer)
  if (next[0] === FACELETS) view.setUint16(2, (view.getUint16(2, true) + turnsBefore) & 0xffff, true)
  for (let at = 0; next[0] === MOVE && at + 9 <= next.length && next[at] === MOVE; at += 9) {
    view.setUint32(at + 2, view.getUint32(at + 2, true) + msBefore, true)
    view.setUint16(at + 6, (view.getUint16(at + 6, true) + turnsBefore) & 0xffff, true)
  }
  if (last) next[8] = FACE_D
  return next
}

const lastTurn = loop.findLast((packet) => packet.bytes[0] === MOVE)
const packets: Array<{ t: number; hex: string; turns: number }> = lead.map((packet) => ({ t: packet.t, hex: Buffer.from(encrypter.encrypt(packet.bytes)).toString('hex'), turns: 0 }))
for (let round = 0; round < LOOPS; round += 1) {
  const shift = round * (to - from)
  for (const packet of loop) packets.push({ t: packet.t + shift, hex: Buffer.from(encrypter.encrypt(renumbered(packet.bytes, round * recorded.length, shift, packet === lastTurn))).toString('hex'), turns: 0 })
}

const decoder = new TurnDecoder(capture.device.mac)
const turns: string[] = []
for (const packet of packets) {
  const events = await decoder.decode(Uint8Array.from(Buffer.from(packet.hex, 'hex')))
  const moves = events.flatMap((event) => event.type === 'MOVE' ? [event.move] : [])
  packet.turns = moves.length
  turns.push(...moves)
}
const wanted = Array.from({ length: LOOPS }, () => [...recorded.slice(0, -1), REPLACED_TURN]).flat()
if (wanted.join(' ') !== turns.join(' ')) throw new Error(`decoded ${turns.length} turns, wanted ${wanted.length}`)

const solved = (await cube3x3x3.kpuzzle()).defaultPattern()
let pattern = solved
turns.forEach((turn, index) => {
  pattern = pattern.applyMove(turn)
  if (index >= SCRAMBLE_TURNS && pattern.experimentalIsSolved({ ignorePuzzleOrientation: true, ignoreCenterOrientation: true })) throw new Error(`solved again after turn ${index + 1}`)
})

writeFileSync(new URL('./stream.json', import.meta.url), JSON.stringify({
  source,
  name: capture.device.name,
  mac: capture.device.mac,
  service: notifications[0].service,
  characteristic: notifications[0].characteristic,
  writeCharacteristic: capture.traffic.find((entry: { op: string }) => entry.op === 'write').characteristic,
  scramble: turns.slice(0, SCRAMBLE_TURNS).join(' '),
  turnCount: turns.length,
  packets
}))
const seconds = (packets.at(-1)!.t - from) / 1000
console.log(`${packets.length} packets, ${turns.length} turns over ${seconds.toFixed(1)} s, ${(turns.length / seconds).toFixed(1)} turns a second`)
