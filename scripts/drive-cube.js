// Turns a simulated cube inside a running page, through the real tracker. For browser checks without hardware.
// Load it with the dev server open: agent-browser eval "$(cat scripts/drive-cube.js)". It puts __drive on window:
//   await __drive.turn("R'")      one turn, named as the solver holds the cube ('wca' as third argument: white up, green front)
//   await __drive.doSetup()       makes the setup turns a trainer or the coach shows
//   await __drive.skill(4)        solves a coach rep, with a stop at the fourth turn when a number is given
//   await __drive.caseRep()       does the algorithm shown for a case
//   await __drive.appSolve()      scrambles and solves on the Solve page
// Set __drive.real = true to turn in real time. Connect a cube in the page first, a recorded one is enough (?replayCube=qiyi).
(async () => {
  const loaded = performance.getEntriesByType('resource').map((e) => e.name)
  const load = (path) => import(loaded.find((name) => new URL(name).pathname === path) ?? path)
  const link = await load('/src/device/CubeConnection.tsx')
  const cs = await load('/src/components/train/cases/caseState.ts')
  const hold = await load('/src/domain/cubeHold.ts')
  const par = await load('/src/domain/cubedex/smartcubeParity.ts')
  const prefs = await (await load('/src/storage/preferences.ts')).readPreferences()
  const db = await load('/src/storage/database.ts')
  const { puzzles } = await load('/node_modules/.vite/deps/cubing_puzzles.js')
  const puzzle = await puzzles['3x3x3'].kpuzzle()
  const rotation = hold.viewRotationForHold(prefs.diagramTopColor, prefs.diagramFrontColor)
  const perm = hold.holdPermutation(rotation)
  const held = Object.fromEntries([...'URFDLB'].map((f) => [par.remapMoveForPlayer(f, perm)[0], f]))
  const physical = (m) => held[m[0]] + m.slice(1)
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  let clock = performance.now()
  const D = window.__drive = { log: [], pace: 12, rotation }
  D.turn = async (move, gap = 180, frame = 'hold') => {
    const quarter = move.endsWith('2') || move.endsWith("2'") ? [move[0], move[0]] : [move]
    for (const [i, q] of quarter.entries()) {
      const real = frame === 'hold' ? physical(q) : q
      if (D.real) { await sleep(i ? 60 : gap); clock = performance.now() } else clock += i ? 90 : gap
      const at = Date.now()
      link.injectCubeEvent({ type: 'MOVE', face: 'URFDLB'.indexOf(real[0]), direction: real.includes("'") ? -1 : 1, move: real, localTimestamp: at, cubeTimestamp: Math.round(clock), timestamp: at })
      await sleep(D.real ? 0 : D.pace)
    }
  }
  const line = (label) => [...document.querySelectorAll(`[aria-label="${label}"] [data-state]`)].map((e) => e.textContent)
  D.setup = () => line('Setup turns')
  D.scramble = () => line('Scramble')
  D.until = async (test, ms = 2500) => { const end = performance.now() + ms; while (performance.now() < end) { const v = test(); if (v) return v; await sleep(25) } return undefined }
  const undo = (moves) => [...moves].reverse().map((m) => m.endsWith('2') ? m : m.endsWith("'") ? m[0] : m + "'")
  D.go = () => document.querySelector('[data-testid=coach-go]')
  D.verdict = () => document.querySelector('[data-testid=coach-verdict]')?.textContent
  D.doSetup = async () => {
    const moves = await D.until(() => { const m = D.setup(); return m.length ? m : undefined })
    if (!moves) return undefined
    for (const m of moves) await D.turn(m)
    await D.until(D.go)
    return moves
  }
  D.skill = async (stopAt) => {
    const moves = await D.doSetup(); if (!moves) return 'no setup'
    clock += 3000
    let i = 0
    for (const m of undo(moves)) { if (!document.querySelector('[data-testid=coach-go]') && i && D.setup().length) break; await D.turn(m, i++ === stopAt ? 1500 : 200) }
    await D.until(() => D.setup().length || !document.querySelector('[data-testid=cube-3d]') || D.scramble().length)
    D.log.push(['skill', D.verdict()]); return D.verdict()
  }
  D.caseRep = async (stopAt) => {
    const moves = await D.doSetup(); if (!moves) return 'no setup'
    const show = [...document.querySelectorAll('main button')].find((b) => b.textContent === 'Show it'); if (show) { show.click(); await sleep(60) }
    const text = [...document.querySelectorAll('main span')].map((e) => e.children.length ? '' : e.textContent).find((t) => /^[URFDLBrfludbxyzM]['2]*( [URFDLBrfludbxyzMES]['2]*){5,}$/.test(t))
    const face = cs.faceTurns(text)
    const from = cs.toHoldFrame(puzzle, link.trackedPattern(), rotation)
    const name = document.querySelector('main strong')?.textContent
    const goals = ['solved', 'oriented', 'f2l']
    const set = /perm/.test(name) ? 'solved' : /pair|edge/i.test(name) ? 'f2l' : 'oriented'
    const pre = ['', 'U', 'U2', "U'"].find((a) => cs.patternMeetsGoal(puzzle, [...(a ? [a] : []), ...face].reduce((p, m) => p.applyMove(m), from), set))
    if (pre === undefined) { D.log.push(['case', name, 'NO SOLUTION', text]); return 'no solution ' + name + ' ' + text }
    clock += 900
    for (const [i, m] of [...(pre ? [pre] : []), ...face].entries()) await D.turn(m, i === stopAt ? 1600 : 170)
    await D.until(() => D.setup().length || D.scramble().length || !document.querySelector('[data-testid=cube-3d]'))
    D.log.push(['case', name, set, D.verdict()]); return name + ': ' + D.verdict() + ' setup ' + moves.length
  }
  D.appSolve = async () => {
    const moves = await D.until(() => { const m = D.scramble(); return m.length ? m : undefined }); if (!moves) return 'no scramble'
    for (const m of moves) await D.turn(m, 150, 'wca')
    await sleep(150); clock += 4000
    const ready = document.querySelector('main').textContent.includes('Inspect. Then solve.')
    for (const m of undo(moves)) await D.turn(m, 200, 'wca')
    return { ready, scramble: moves.length }
  }
  D.historySolve = async (index) => {
    const all = (await db.repositories.solves.all()).filter((s) => s.source === 'acubemy').sort((a, b) => b.endedAt - a.endedAt)
    const solve = all[index]
    await link.setSharedScramble(solve.scramble)
    const fire = (m, at) => link.injectCubeEvent({ type: 'MOVE', face: 'URFDLB'.indexOf(m[0]), direction: m.includes("'") ? -1 : 1, move: m, localTimestamp: at, cubeTimestamp: at, timestamp: at })
    let at = Date.now() - 60000
    for (const m of solve.scramble.split(/\s+/)) for (const q of m.endsWith('2') ? [m[0], m[0]] : [m]) { fire(q, at += 150); await sleep(5) }
    await sleep(120); at += 5000
    for (const [i, m] of solve.moves.entries()) { fire(m, at + solve.moveOffsetsMs[i]); await sleep(5) }
    return solve.id + ' ' + (solve.endedAt - solve.startedAt)
  }
  D.reps = () => document.querySelector('[aria-current=step]')?.getAttribute('aria-label')
  return 'ready ' + rotation
})()
