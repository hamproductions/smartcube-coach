import type { NativeCanvas } from 'react-native-webgpu'

/** three.js expects a DOM canvas. It only needs the size and a few empty methods. */
export class ThreeCanvas {
  constructor(private readonly canvas: NativeCanvas) {}
  get width() { return this.canvas.width }
  set width(value: number) { this.canvas.width = value }
  get height() { return this.canvas.height }
  set height(value: number) { this.canvas.height = value }
  get clientWidth() { return this.canvas.width }
  get clientHeight() { return this.canvas.height }
  style = {}
  addEventListener() {}
  removeEventListener() {}
  dispatchEvent() {}
  setPointerCapture() {}
  releasePointerCapture() {}
}
