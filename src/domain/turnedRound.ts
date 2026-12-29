import { conjugateQuaternion, multiplyQuaternions, type Quaternion } from './gyro'

const AXIS = { U: 'y', D: 'y', R: 'x', L: 'x', F: 'z', B: 'z' } as const
/** A cube leans in the hands all the time. Turned further than this, another side is in front. */
export const ROUND_DEGREES = 55
export type CubeSide = keyof typeof AXIS

/**
 * How far the whole cube has been turned round about the axis through one of its sides, in degrees from -180 to 180. Leaning it, looking
 * all the way round it and any way back home leave nothing. Both ways the cube lies as `gyroSensorQuaternion` gives them.
 */
export function turnedRound(from: Quaternion, to: Quaternion, side: CubeSide) {
  const step = multiplyQuaternions(conjugateQuaternion(from), to)
  const degrees = 2 * Math.atan2(step[AXIS[side]], step.w) * 180 / Math.PI
  return degrees > 180 ? degrees - 360 : degrees <= -180 ? degrees + 360 : degrees
}
