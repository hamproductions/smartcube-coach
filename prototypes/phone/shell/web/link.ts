export type CubeLink = {
  find(options: RequestDeviceOptions): Promise<{ id: string; name: string; manufacturerData?: Map<number, DataView> }>
  open(id: string, onDrop: () => void): Promise<void>
  close(id: string): Promise<void>
  services(id: string): Promise<Array<{ uuid: string; characteristics: Array<{ uuid: string; properties: Partial<BluetoothCharacteristicProperties> }> }>>
  listen(id: string, service: string, characteristic: string, onValue: (value: DataView) => void): Promise<void>
  silence(id: string, service: string, characteristic: string): Promise<void>
  write(id: string, service: string, characteristic: string, value: DataView): Promise<void>
}

export const bytesOf = (hex: string) => new DataView(Uint8Array.from(hex.match(/../g) ?? [], (pair) => parseInt(pair, 16)).buffer)
