export class TurnClock {
  private lag?: number

  /** Bluetooth delivers turns in bursts, so gaps come from the cube's clock, placed on the page's clock by the least-delayed turn. */
  stamp(cubeTimestamp: number | null | undefined, receivedAt: number) {
    if (cubeTimestamp === null || cubeTimestamp === undefined) return receivedAt
    const lag = receivedAt - cubeTimestamp
    if (this.lag === undefined || lag < this.lag) this.lag = lag
    return cubeTimestamp + this.lag
  }

  reset() { this.lag = undefined }
}
