// Plays the Train page with the cube of scripts/fake-bluetooth-cube.js, through the browser's Bluetooth. Load that one first, with the dev server open.
//   await __play.connect()             presses the page's own Connect button
//   await __play.mix(40)               turns the real cube anywhere, before the page is opened or between cases
//   await __play.again()               four turns back: the case starts again
//   await __play.cases(10, { gap: 90, look: 450, grip: 'URFDLB', wrong: 0.1 })
//   await __play.tumble(20, { lean: 30 })   the same with a gyroscope, turned round in the hands between two cases
//   await __play.crosses(5, { only: 3 })   the shortest way of each cross under "Cross", or only its first turns. With { pair: 700 } the first pair follows after that many ms
//   await __play.covered(10)           the cases of the way "Covered", known by their position alone
//   await __play.pairs(3, { stuck: false })   four pairs each, easy ones first, or a stuck one first
//   await __play.held(5, { round: [1] })   the pairs held still, with the whole cube turned round in the second one
//   await __play.undo()                solves the cube on the screen, whichever page shows it
//   await __play.real(30, recorded, { speed: 3 })   turns recorded from a real cube
// `grip` names the sides as they lie in the hands, `wrong` is the share of cases with two wrong turns that are taken back.
(async () => {
  const load = (path) => import(path)
  const { faceTurnsOnly } = await load('/src/domain/faceTurnsOnly.ts')
  const { reportedSides, viewRotationForHold } = await load('/src/domain/cubeHold.ts')
  const prefs = await (await load('/src/storage/preferences.ts')).readPreferences()
  const held = reportedSides(viewRotationForHold(prefs.diagramTopColor, prefs.diagramFrontColor))
  const { wait } = window.__cube
  const until = async (test, ms = 3000) => { const end = performance.now() + ms; while (performance.now() < end) { const value = test(); if (value) return value; await wait(10) } return undefined }
  const button = (text) => [...document.querySelectorAll('main button, header button, button')].find((entry) => text.test(entry.textContent.trim()) && entry.offsetParent)
  const quarters = (moves) => moves.flatMap((move) => move.includes('2') ? [move[0], move[0]] : [move])
  const back = (moves) => [...moves].reverse().map((move) => move.endsWith("'") ? move[0] : `${move}'`)
  const P = window.__play = { missed: [] }
  let frame = ''
  P.connect = async () => { button(/^Connect/).click(); return Boolean(await until(() => document.querySelector('[aria-label*="cube connected"]'), 6000)) }
  const learn = async () => {
    if (P.algorithm().length) return
    button(/·/).click()
    await until(() => button(/^Learn$/))
    button(/^Learn$/).click()
    await until(() => P.algorithm().length)
  }
  P.mix = async (count, gap = 10) => { for (let i = 0; i < count; i++) await __cube.turn('URFDLB'[Math.floor(Math.random() * 6)] + (Math.random() < 0.5 ? "'" : ''), gap) }
  P.again = async () => { await wait(500); await __cube.turn("L' L' L' L'", 60); await wait(500) }
  P.algorithm = () => [...document.querySelectorAll('[aria-label="Algorithm"] span')].map((entry) => entry.textContent)
  P.shown = () => document.querySelector('[data-testid=cube-3d]')?.dataset.setupAlg
  P.clock = () => document.querySelector('[aria-label=Timer]')?.textContent
  P.counts = () => window.__play.solved
  P.solved = 0
  P.cases = async (count, { gap = 90, look = 450, grip = 'URFDLB', wrong = 0 } = {}) => {
    await learn()
    const send = async (move, pause = gap) => __cube.turn(held[grip['URFDLB'.indexOf(move[0])]] + move.slice(1), pause)
    for (let i = 0; i < count; i++) {
      await wait(look)
      const before = P.shown()
      const written = P.algorithm()
      const fold = faceTurnsOnly(written.join(' ').replace(/2'/g, '2'), frame)
      const moves = quarters(fold.moves)
      if (Math.random() < wrong) { const slip = ['R', "L'"]; for (const move of [...slip, ...back(slip)]) await send(move) }
      for (const move of moves) await send(move)
      const next = await until(() => P.shown() !== before && P.clock() !== 'Missed' && !(P.shown() ?? '').startsWith(before), 700)
      if (next === undefined) { P.missed.push([i, written.join(' '), P.shown(), P.clock()]); return P.report() }
      frame = fold.rotation
      P.solved++
    }
    return P.report()
  }
  P.covered = async (count, { gap = 90, look = 450, only = 99 } = {}) => {
    const { caseRecords } = await load('/src/coaching/run/caseRecords.ts')
    const { heldSetup } = await load('/src/domain/heldSetup.ts')
    const { withTopTurned } = await load('/src/components/train/cases/caseState.ts')
    const { repositories } = await load('/src/storage/database.ts')
    const stored = await repositories.algorithms.all()
    const known = [...stored, ...caseRecords(P.ids ?? [], stored).values()].flatMap((record) => ['', 'U', 'U2', "U'"].map((top) => withTopTurned(record, top)))
    const rotation = viewRotationForHold(prefs.diagramTopColor, prefs.diagramFrontColor)
    for (let i = 0; i < count; i++) {
      await wait(look)
      const before = P.shown()
      const record = known.find((entry) => before === `${rotation} ${heldSetup(entry.setup)}`)
      if (!record) { P.missed.push([i, 'unknown', before]); return P.report() }
      const fold = faceTurnsOnly(record.algorithm.replace(/[()]/g, ' ').replace(/2'/g, '2'), frame)
      for (const move of quarters(fold.moves).slice(0, only)) await __cube.turn(held[move[0]] + move.slice(1), gap)
      if (only < 99) return P.clock()
      if (await until(() => P.shown() !== before && !P.shown().startsWith(before), 900) === undefined) { P.missed.push([i, record.id, record.algorithm, P.shown()]); return P.report() }
      frame = fold.rotation
      P.solved++
    }
    return P.report()
  }
  P.pairs = async (count, { gap = 60, look = 600, stuck = false } = {}) => {
    const { mixedCube } = await load('/src/coaching/crossDrill.ts')
    const { openPairs } = await load('/src/domain/openPairs.ts')
    const { buildF2lCases } = await load('/src/domain/f2lCases.ts')
    const { f2lCatalogueRecords } = await load('/src/domain/training.ts')
    const { optimalCrossPlusPairSolution } = await load('/src/domain/pairSolver.ts')
    const known = P.f2l ??= f2lCatalogueRecords(await buildF2lCases(['FR', 'FL', 'BL', 'BR'])).map(({ algorithm }) => faceTurnsOnly(algorithm.replace(/[()]/g, ' ').replace(/2'/g, '2'))).filter(({ rotation }) => !rotation).map(({ moves }) => moves.join(' '))
    const dig = ["R U R'", "L' U' L", "R' U R", "L U' L'"]
    const isWhole = (cube) => [4, 5, 6, 7].every((edge) => cube.patternData.EDGES.pieces[edge] === edge && cube.patternData.EDGES.orientation[edge] === 0)
    for (let i = 0; i < count; i++) {
      await wait(look)
      const before = P.shown()
      let at = await mixedCube(before.replace(/^([xyz][2']? ?)+/, ''))
      const ways = []
      for (let open = openPairs(at); open.length && ways.length < 40; open = openPairs(at)) {
        const names = open.map(({ slot }) => slot)
        const found = []
        for (const top of ['', 'U ', 'U2 ', "U' "]) for (const way of known) {
          const next = at.applyAlg(top + way)
          const left = isWhole(next) ? openPairs(next).map(({ slot }) => slot) : names
          if (left.length < names.length && left.every((slot) => names.includes(slot))) found.push({ moves: (top + way).split(' '), isEasy: open.find(({ slot }) => !left.includes(slot)).isEasy })
        }
        const best = found.filter(({ isEasy }) => isEasy !== stuck).sort((one, other) => one.moves.length - other.moves.length)[0] ?? found[0]
        const free = dig.filter((way) => openPairs(at.applyAlg(way)).length === open.length && isWhole(at.applyAlg(way)))
        const dug = stuck && open.length === 4 && await optimalCrossPlusPairSolution(at, open.find(({ isEasy }) => !isEasy).slot, 11)
        const moves = (dug || best)?.moves ?? free[Math.floor(Math.random() * free.length)].split(' ')
        ways.push(moves)
        at = at.applyAlg(moves.join(' '))
      }
      for (const moves of ways) for (const move of quarters(moves)) await __cube.turn(held[move[0]] + move.slice(1), gap)
      if (await until(() => !P.shown().startsWith(before), 2500) === undefined) { P.missed.push([i, ways.join('|'), P.shown(), P.clock()]); return P.report() }
      P.solved++
    }
    return P.report() + ' ' + document.querySelector('[role=status]').textContent
  }
  P.crosses = async (count, { gap = 90, look = 450, grip = 'URFDLB', only = 99, pair } = {}) => {
    const { optimalCrossPlusPairSolution } = await load('/src/domain/pairSolver.ts')
    const { mixedCube, shortestCross } = await load('/src/coaching/crossDrill.ts')
    for (let i = 0; i < count; i++) {
      await wait(look)
      const before = P.shown()
      const start = await mixedCube(before.replace(/^([xyz][2']? ?)+/, ''))
      const moves = await shortestCross(start)
      for (const move of quarters(moves).slice(0, only)) await __cube.turn(held[grip['URFDLB'.indexOf(move[0])]] + move.slice(1), gap)
      if (only < 99) return P.clock()
      if (pair !== undefined) {
        const crossed = moves.length ? start.applyAlg(moves.join(' ')) : start
        let best
        for (const slot of ['FR', 'FL', 'BR', 'BL']) { const found = await optimalCrossPlusPairSolution(crossed, slot, 8); if (found && (!best || found.length < best.length)) best = found }
        await wait(pair)
        for (const move of quarters(best.moves)) await __cube.turn(held[grip['URFDLB'.indexOf(move[0])]] + move.slice(1), gap)
        moves.push('|', ...best.moves)
      }
      if (await until(() => !P.shown().startsWith(before), 2000) === undefined) { P.missed.push([i, moves.join(' '), P.shown(), P.clock()]); return P.report() }
      P.solved++
    }
    return P.report()
  }
  /** Like `cases`, with a gyroscope: between two cases the cube is turned round in the hands, and it leans all the time. */
  P.tumble = async (count, { gap = 90, look = 450, lean = 30, turns = ['', 'y', "y'", 'y2'] } = {}) => {
    const { multiplyQuaternions: times } = await load('/src/domain/gyro.ts')
    const about = (x, y, z, degrees) => { const half = degrees * Math.PI / 360; return { x: x * Math.sin(half), y: y * Math.sin(half), z: z * Math.sin(half), w: Math.cos(half) } }
    const axis = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }
    const step = (name) => about(...axis[name[0]], name.includes('2') ? 180 : name.endsWith("'") ? 90 : -90)
    const zero = about(0.3, 0.86, 0.41, 75)
    const stand = () => {
      const slant = about(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5, (Math.random() - 0.5) * 2 * lean)
      const { x, y, z, w } = times(zero, times(slant, P.way.split(' ').filter(Boolean).reduce((all, name) => times(step(name), all), about(1, 0, 0, 0))))
      __cube.stand({ x, y: -z, z: y, w })
    }
    P.way ??= viewRotationForHold(prefs.diagramTopColor, prefs.diagramFrontColor)
    await learn()
    stand()
    for (let i = 0; i < count; i++) {
      // Whoever turns the cube round while looking sees the one on the screen turn with it, so its sides stay the ones it had when the case came.
      const sides = reportedSides(P.way)
      await wait(look / 2)
      P.way = `${P.way} ${turns[Math.floor(Math.random() * turns.length)]}`.trim()
      stand()
      await wait(look / 2)
      const before = P.shown()
      const written = P.algorithm()
      const fold = faceTurnsOnly(written.join(' ').replace(/2'/g, '2'))
      const moves = quarters(fold.moves)
      for (const [index, move] of moves.entries()) { if (index === moves.length - 1) P.way = `${P.way} ${fold.rotation}`.trim(); if (index % 4 === 3 || index === moves.length - 1) stand(); await __cube.turn(sides[move[0]] + move.slice(1), gap) }
      if ((await until(() => !(P.shown() ?? '').startsWith(before), 700)) === undefined) { P.missed.push([i, P.way, written.join(' '), P.shown()]); return P.report() }
      P.solved++
    }
    return P.report()
  }
  /** The pairs of "Held still": solved the way the page would show, with the cube leaning in the hands. `round` says for which tries (0, 1, ...) it is turned round on the way, `peek` for which it is only turned to see its back, and home again or on all the way round. */
  P.held = async (count, { gap = 120, look = 700, lean = 18, round = [], peek = [] } = {}) => {
    const { multiplyQuaternions: times } = await load('/src/domain/gyro.ts')
    const about = (x, y, z, degrees) => { const half = degrees * Math.PI / 360; return { x: x * Math.sin(half), y: y * Math.sin(half), z: z * Math.sin(half), w: Math.cos(half) } }
    const zero = about(0.3, 0.86, 0.41, 75)
    P.yaw ??= 0
    const lies = (yaw) => {
      const slant = about(Math.random() - 0.5, 0, Math.random() - 0.5, (Math.random() - 0.5) * 2 * lean)
      const { x, y, z, w } = times(zero, times(slant, times(about(0, 1, 0, -yaw), about(0, 0, 1, 180))))
      __cube.stand({ x, y: -z, z: y, w })
    }
    const swing = async (to) => { const from = P.yaw; for (let i = 1; i <= 6; i++) { lies(from + (to - from) * i / 6); await wait(35) } P.yaw = to }
    lies(P.yaw)
    for (let i = 0; i < count; i++) {
      await wait(look)
      if (peek.includes(i)) { const home = P.yaw; await swing(home + 150); await wait(250); await swing(i % 2 ? home + 360 : home); P.yaw = home }
      const before = P.shown()
      const quartersRound = Math.round(P.yaw / 90)
      const sides = reportedSides(`${viewRotationForHold(prefs.diagramTopColor, prefs.diagramFrontColor)} ${Array(((quartersRound % 4) + 4) % 4).fill('y').join(' ')}`.trim())
      const moves = back(quarters(faceTurnsOnly(before.replace(/^([xyz][2']? ?)+/, '')).moves))
      for (const [index, move] of moves.entries()) {
        if (round.includes(i) && index === Math.floor(moves.length / 2)) await swing(P.yaw + 90)
        if (index % 3 === 2) lies(P.yaw)
        await __cube.turn(sides[move[0]] + move.slice(1), gap)
      }
      if ((await until(() => !(P.shown() ?? '').startsWith(before) || P.algorithm().length, 1500)) === undefined) { P.missed.push([i, before, P.shown()]); return P.report() }
      P.solved++
    }
    return P.report() + ' ' + document.querySelector('[role=status]').textContent
  }
  /** Recorded turns of a real cube: { caseId: [{ hand, at, follows }] }, with the pauses of the recording divided by `speed`. */
  P.real = async (count, recorded, { speed = 1, look = 450 } = {}) => {
    const { repositories } = await load('/src/storage/database.ts')
    const { heldSetup } = await load('/src/domain/heldSetup.ts')
    const records = await repositories.algorithms.all()
    let hold = ''
    for (let i = 0; i < count; i++) {
      await wait(look)
      const before = P.shown()
      const record = records.find((entry) => recorded[entry.id] && before === `${viewRotationForHold(prefs.diagramTopColor, prefs.diagramFrontColor)} ${heldSetup(entry.setup)}`)
      if (!record) { P.missed.push([i, 'no recording', before]); return P.report() }
      const take = recorded[record.id][i % recorded[record.id].length]
      const turns = faceTurnsOnly(take.hand.join(' '), hold).moves
      for (const [index, move] of turns.entries()) {
        const pause = index + 1 < turns.length ? (take.at[index + 1] - take.at[index]) / speed : 5
        await __cube.turn(held[move[0]] + move.slice(1), Math.min(1500, Math.max(0, pause)))
      }
      if ((await until(() => !(P.shown() ?? '').startsWith(before), 500)) === undefined) { P.missed.push([i, record.id, take.hand.join(' '), P.shown()]); return P.report() }
      hold = faceTurnsOnly('', [hold, take.follows].filter(Boolean).join(' ')).rotation
      P.solved++
    }
    return P.report()
  }
  /** Solves whatever cube is on the screen by turning everything back that its page says was done to it. */
  P.undo = async (gap = 60, count = Infinity) => {
    const cube = document.querySelector('[data-testid=cube-3d]')
    const rotation = viewRotationForHold(prefs.diagramTopColor, prefs.diagramFrontColor)
    const isHeld = !cube.dataset.viewRotation && cube.dataset.setupAlg.startsWith(rotation)
    const done = quarters(faceTurnsOnly(isHeld ? cube.dataset.setupAlg.slice(rotation.length) : cube.dataset.setupAlg).moves)
    for (const move of back(done).slice(0, count)) await __cube.turn(isHeld ? held[move[0]] + move.slice(1) : move, gap)
    return done.length
  }
  P.report = () => JSON.stringify({ solved: P.solved, missed: P.missed, clock: P.clock(), mix: __cube.turned })
  return 'ready'
})()
