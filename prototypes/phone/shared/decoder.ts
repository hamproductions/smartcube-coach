import { GanGen4CubeEncrypter } from '../../../node_modules/smartcube-web-bluetooth/src/gan-cube-encrypter'
import { GanGen4ProtocolDriver, type GanCubeEvent } from '../../../node_modules/smartcube-web-bluetooth/src/gan-cube-protocol'
import { GAN_ENCRYPTION_KEYS } from '../../../node_modules/smartcube-web-bluetooth/src/gan-cube-definitions'
import { macStringToSaltOrThrow } from '../../../node_modules/smartcube-web-bluetooth/src/gan-mac-salt'

const silent = { sendCommandMessage: async () => undefined, disconnect: async () => undefined }

export class TurnDecoder {
  private driver = new GanGen4ProtocolDriver()
  private readonly encrypter: GanGen4CubeEncrypter

  constructor(mac: string) {
    const key = GAN_ENCRYPTION_KEYS[0]
    this.encrypter = new GanGen4CubeEncrypter(new Uint8Array(key.key), new Uint8Array(key.iv), macStringToSaltOrThrow(mac))
  }

  restart() {
    this.driver = new GanGen4ProtocolDriver()
  }

  decode(packet: Uint8Array): Promise<GanCubeEvent[]> {
    return this.driver.handleStateEvent(silent as never, this.encrypter.decrypt(packet))
  }
}
