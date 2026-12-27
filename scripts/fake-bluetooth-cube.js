// A cube for the browser's own Bluetooth: any page that uses smartcube-web-bluetooth can connect to it, this app and the reference sites alike.
// agent-browser eval "$(cat scripts/fake-bluetooth-cube.js)", then press the page's Connect button.
//   __cube.stand({ x, y, z, w })        how the cube lies, as its gyroscope would report it
//   await __cube.turn("R U2 R'", 150)   turns with 150 ms between them; a half turn arrives as two quarter turns
// It speaks the GoCube protocol (node_modules/smartcube-web-bluetooth/src/smartcube/protocols/gocube.ts), which is not encrypted.
(() => {
  if (window.__cube) return 'there already'
  const UUID = (n) => `6e40000${n}-b5a3-f393-e0a9-e50e24dcca9e`
  const wait = (ms) => new Promise((done) => setTimeout(done, ms))
  const packet = (type, body) => {
    const bytes = [0x2a, body.length + 4, type, ...body]
    return new DataView(new Uint8Array([...bytes, bytes.reduce((a, b) => a + b, 0) & 255, 13, 10]).buffer)
  }
  const service = {}
  const read = Object.assign(new EventTarget(), { uuid: UUID(3), service, properties: { notify: true }, value: null, startNotifications: async () => read, stopNotifications: async () => read })
  const send = (value) => { read.value = value; read.dispatchEvent(new Event('characteristicvaluechanged')) }
  const solved = [0, 1, 2, 3, 4, 5].flatMap((face) => Array(9).fill(face))
  const answer = async (data) => {
    const command = new Uint8Array(data.buffer ?? data)[0]
    if (command === 51 && !cube.turned) setTimeout(() => send(packet(2, [...solved, 0, 0, 0, 0, 0, 0])), 5)
    if (command === 50) setTimeout(() => send(packet(5, [87])), 5)
  }
  const write = Object.assign(new EventTarget(), { uuid: UUID(2), service, properties: { write: true, writeWithoutResponse: true }, writeValue: answer, writeValueWithResponse: answer, writeValueWithoutResponse: answer })
  Object.assign(service, { uuid: UUID(1), isPrimary: true, getCharacteristic: async (id) => id === UUID(2) ? write : read, getCharacteristics: async () => [write, read] })
  const device = Object.assign(new EventTarget(), { id: 'fake-cube', name: 'GoCube_FAKE01', forget: async () => undefined })
  device.gatt = { device, connected: false, connect: async () => { device.gatt.connected = true; return device.gatt }, disconnect: () => { device.gatt.connected = false; device.dispatchEvent(new Event('gattserverdisconnected')) }, getPrimaryServices: async () => [service], getPrimaryService: async () => service }
  service.device = device
  const cube = window.__cube = { turned: 0, device, wait }
  cube.turn = async (moves, gap = 150) => {
    for (const move of moves.replace(/[()]/g, '').split(/\s+/).filter(Boolean)) {
      for (let i = 0; i < (move.includes('2') ? 2 : 1); i++) {
        cube.turned++
        send(packet(1, ['BFUDRL'.indexOf(move[0]) * 2 + (move.includes("'") ? 1 : 0), 0]))
        await wait(gap)
      }
    }
  }
  cube.stand = ({ x, y, z, w }) => send(packet(3, [...[x, -z, -y, w].map((value) => Math.round(value * 10000)).join('#')].map((letter) => letter.charCodeAt(0))))
  Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: { getAvailability: async () => true, requestDevice: async () => device, getDevices: async () => [], addEventListener() {}, removeEventListener() {} } })
  return 'ready'
})()
