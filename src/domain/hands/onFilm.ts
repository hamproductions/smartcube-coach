/**
 * The second at which CubeHead turns each case in his two films, with the algorithm he uses, from the cases on
 * https://www.cube.academy/oll-algs and https://www.cube.academy/pll-algs (read on 28 December 2026). Each algorithm was
 * matched to its case by what it solves, and the 57 OLL pictures beside them by their yellow stickers.
 */
const FILMS = { oll: 'Q947zZRYMdg', pll: 'QVXKNAjl_0k' }

const AT: Record<string, [seconds: number, algorithm: string]> = {
  'pll-aa': [201, "x R' U R' D2 R U' R' D2 R2 x'"],
  'pll-ab': [164, "x R2 D2 R U R' D2 R U' R x'"],
  'pll-e': [229, "x' R U' R' D R U R' D' R U R' D R U' R' D' x"],
  'pll-f': [289, "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R"],
  'pll-ga': [740, "R2 U R' U R' U' R U' R2 D U' R' U R D'"],
  'pll-gb': [710, "D R' U' R U D' R2 U R' U R U' R U' R2"],
  'pll-gc': [808, "D R2 U' R U' R U R' U R2 D' U R U' R'"],
  'pll-gd': [775, "R U R' U' D R2 U' R U' R' U R' U R2 D'"],
  'pll-h': [124, "M2 U' M2 U2 M2 U' M2"],
  'pll-ja': [413, "x R2 F R F' R U2 r' U r U2 x'"],
  'pll-jb': [370, "R U R' F' R U R' U' R' F R2 U' R'"],
  'pll-na': [528, "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'"],
  'pll-nb': [654, "R' U R U' R' F' U' F R U R' U' R U' f R f'"],
  'pll-ra': [443, "R U' R' U' R U R D R' U' R D' R' U2 R'"],
  'pll-rb': [485, "R' U2 R U2 R' F R U R' U' R' F' R2"],
  'pll-t': [332, "R U R' U' R' F R2 U' R' U' R U R' F'"],
  'pll-ua': [55, "R U R' U R' U' R2 U' R' U R' U R"],
  'pll-ub': [21, "R' U R' U' R3 U' R' U R U R2"],
  'pll-v': [609, "R' U R' U' R D' R' D R' U D' R2 U' R2 D R2"],
  'pll-y': [567, "F R U' R' U' R U R' F' R U R' U' R' F R F'"],
  'pll-z': [96, "M' U' M2 U' M2 U' M' U2 M2"],
  'oll-01': [1107, "R U2 R2 F R F' U2 R' F R F'"],
  'oll-02': [1125, "f U R U' R' S' U R U' R' F'"],
  'oll-03': [1232, "R' F2 R2 U2 R' F R U2 R2 F2 R"],
  'oll-04': [1202, "R' F2 R2 U2 R' F' R U2 R2 F2 R"],
  'oll-05': [225, "r' U2 R U R' U r"],
  'oll-06': [193, "r U2 R' U' R U' r'"],
  'oll-07': [283, "r U R' U R U2 r'"],
  'oll-08': [298, "R' F' r U' r' F2 R"],
  'oll-09': [599, "R U R' U' R' F R2 U R' U' F'"],
  'oll-10': [623, "R U R' U R' F R F' R U2 R'"],
  'oll-11': [317, "r' R2 U R' U R U2 R' U M'"],
  'oll-12': [342, "r R2 U' R U' R' U2 R U' M"],
  'oll-13': [964, "F U R U' R2 F' R U R U' R'"],
  'oll-14': [983, "R' F R U R' F' R F U' F'"],
  'oll-15': [944, "R' F' R L' U' L U R' F R"],
  'oll-16': [921, "r U r' R U R' U' r U' r'"],
  'oll-17': [1144, "F R' F' R U S' R U' R' S"],
  'oll-18': [1187, "r U R' U R U2 r' r' U' R U' R' U2 r"],
  'oll-19': [1161, "S' R U R' S U' R' F R F'"],
  'oll-20': [1254, "S R' U' R U R U R U' R' S'"],
  'oll-21': [65, "R U R' U R U' R' U R U2 R'"],
  'oll-22': [81, "R U2 R2 U' R2 U' R2 U2 R"],
  'oll-23': [141, "R2 D R' U2 R D' R' U2 R'"],
  'oll-24': [123, "R U R D R' U' R D' R2"],
  'oll-25': [105, "R2 D' R U' R' D R U R"],
  'oll-26': [43, "R U2 R' U' R U' R'"],
  'oll-27': [21, "R U R' U R U2 R'"],
  'oll-28': [247, "r U R' U' M U R U' R'"],
  'oll-29': [1006, "r2 D' r U r' D r2 U' r' U' r"],
  'oll-30': [1026, "F U R U2 R' U' R U2 R' U' F'"],
  'oll-31': [477, "R' U' F U R U' R' F' R"],
  'oll-32': [451, "S R U R' U' R' F R f'"],
  'oll-33': [160, "R U R' U' R' F R F'"],
  'oll-34': [517, "f R f' U' r' U' R U M'"],
  'oll-35': [577, "R U2 R2 F R F' R U2 R'"],
  'oll-36': [670, "L' U' L U' L' U L U r U' r' F"],
  'oll-37': [560, "F R' F' R U R U' R'"],
  'oll-38': [648, "R U R' U R U' R' U' R' F R F'"],
  'oll-39': [392, "f' r U r' U' r' F r S"],
  'oll-40': [369, "f R' F' R U R U' R' S'"],
  'oll-41': [1047, "R U R' U R U2 R' F R U R' U' F'"],
  'oll-42': [1071, "R' U' F2 u' R U R' D R2 B"],
  'oll-43': [436, "R' U' F' U F R"],
  'oll-44': [415, "F U R U' R' F'"],
  'oll-45': [162, "F R U R' U' F'"],
  'oll-46': [496, "R' U' R' F R F' U R"],
  'oll-47': [703, "F R' F' R U2 R U' R' U R U2 R'"],
  'oll-48': [690, "F R U R' U' R U R' U' F'"],
  'oll-49': [766, "r U' r2 U r2 U r2 U' r"],
  'oll-50': [789, "r' U r2 U' r2 U' r2 U r'"],
  'oll-51': [814, "F U R U' R' U R U' R' F'"],
  'oll-52': [844, "R' F' U' F U' R U R' U R"],
  'oll-53': [741, "r' U' R U' R' U R U' R' U2 r"],
  'oll-54': [723, "r U R' U R U' R' U R U2 r'"],
  'oll-55': [887, "R' F R U R U' R2 F' R2 U' R' U R U R'"],
  'oll-56': [864, "r U r' U R U' R' U R U' R' r U' r'"],
  'oll-57': [264, "R U R' U' M' U R U' r'"]
}

export const filmedCases = Object.keys(AT)

export function filmOf(caseId: string) {
  const found = AT[caseId]
  if (!found) return undefined
  const [seconds, algorithm] = found
  return { url: `https://www.youtube.com/watch?v=${FILMS[caseId.slice(0, 3) as keyof typeof FILMS]}&t=${seconds}s`, algorithm }
}
