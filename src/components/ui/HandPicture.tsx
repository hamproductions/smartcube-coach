import { css } from 'styled-system/css'
import type { Hand, Motion, Part } from '../../domain/hands/fingerTricks'

/** Little finger to index as they stand in the left hand. */
const FINGERS: Array<{ part: Part; x: number; top: number }> = [{ part: 'little', x: 0, top: 6 }, { part: 'ring', x: 5, top: 2 }, { part: 'middle', x: 10, top: 0 }, { part: 'index', x: 15, top: 2.5 }]
const colours = css({ display: 'block', maxW: 'full', h: 'auto', '--finger': '{colors.face}', '--still': '{colors.outline}', '--cube': '{colors.floating}', '--layer': '{colors.cube.d}', '--line': '{colors.body}' })

function HandShape({ side, motion }: { side: Hand; motion?: Motion }) {
  const parts = motion?.parts ?? []
  const paint = (part: Part) => (parts.includes(part) ? 'var(--finger)' : 'var(--still)')
  const order: Part[] = motion?.isAnyOrder ? [] : parts.filter((part) => part !== 'wrist')
  return (
    <g transform={side === 'left' ? 'translate(1 16) scale(1.55)' : 'translate(139 16) scale(-1.55 1.55)'}>
      {FINGERS.map(({ part, x, top }) => <rect key={part} x={x} y={top} width="4.2" height={16 - top} rx="2.1" fill={paint(part)} />)}
      {order.length > 1 && FINGERS.map(({ part, x, top }) => order.includes(part) && Array.from({ length: order.indexOf(part) + 1 }, (_, dot) => <circle key={`${part}${dot}`} cx={x + 2.1} cy={top + 2.4 + dot * 2.6} r="0.9" fill="var(--line)" />))}
      <rect x="0" y="13" width="19.2" height="13" rx="4" fill={paint('wrist')} />
      <rect x="17" y="13.5" width="4.2" height="11" rx="2.1" transform="rotate(-38 19 19)" fill={paint('thumb')} />
    </g>
  )
}

const LEFT = 46, SIDE = 48, TOP = 26, BACK = 10, IN = 7
/** A sticker of the front, or of the top as it runs away from the solver. */
const front = (row: number, column: number) => { const cell = SIDE / 3; return [[column, row], [column + 1, row], [column + 1, row + 1], [column, row + 1]].map(([x, y]) => `${LEFT + x * cell},${TOP + y * cell}`).join(' ') }
const top = (row: number, column: number) => [[column, row], [column + 1, row], [column + 1, row + 1], [column, row + 1]].map(([x, y]) => {
  const near = y / 3
  const inset = IN * (1 - near)
  return `${LEFT + inset + (x / 3) * (SIDE - 2 * inset)},${BACK + near * (TOP - BACK)}`
}).join(' ')

const ALL = [0, 1, 2]
/** Columns, rows and depths (0 is the front) that go along with a turn. */
function layerOf(move: string) {
  const letter = move[0]
  const isWide = letter === letter.toLowerCase() && !/[xyz]/.test(letter) || move[1] === 'w'
  const range = (near: number, next: number) => (isWide ? [near, next] : [near])
  switch (letter.toUpperCase()) {
    case 'R': return { columns: range(2, 1), rows: ALL, depths: ALL }
    case 'L': return { columns: range(0, 1), rows: ALL, depths: ALL }
    case 'M': return { columns: [1], rows: ALL, depths: ALL }
    case 'U': return { columns: ALL, rows: range(0, 1), depths: ALL }
    case 'D': return { columns: ALL, rows: range(2, 1), depths: ALL }
    case 'E': return { columns: ALL, rows: [1], depths: ALL }
    case 'F': return { columns: ALL, rows: ALL, depths: range(0, 1) }
    case 'B': return { columns: ALL, rows: ALL, depths: range(2, 1) }
    case 'S': return { columns: ALL, rows: ALL, depths: [1] }
    default: return { columns: ALL, rows: ALL, depths: ALL }
  }
}

const middle = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
const RADIUS = 15.5
const CENTRE = { x: LEFT + SIDE / 2, y: TOP + SIDE / 2 }

function Arrow({ move, isBackwards = false }: Pick<Motion, 'move' | 'isBackwards'>) {
  const letter = move[0].toUpperCase()
  const isBack = move.endsWith("'") || isBackwards
  const heads = move.includes('2') ? 2 : 1
  const { columns, rows } = layerOf(move)
  const cell = SIDE / 3
  const turns = (at: { x: number; y: number }, angle: number) => (
    <g transform={`translate(${at.x} ${at.y}) rotate(${angle})`}>
      <path d={`M-15 0H${heads === 2 ? 6 : 10}`} stroke="var(--line)" strokeWidth="4" strokeLinecap="round" fill="none" />
      {Array.from({ length: heads }, (_, index) => <path key={index} data-head d="M0 -6.5L9 0L0 6.5Z" transform={`translate(${8 - index * 9} 0)`} fill="var(--line)" />)}
    </g>
  )
  if ('FBSZ'.includes(letter)) {
    const isClockwise = isBack === (letter === 'B')
    const at = (angle: number) => `${RADIUS * Math.cos(angle * Math.PI / 180)} ${RADIUS * Math.sin(angle * Math.PI / 180)}`
    return (
      <g transform={`translate(${CENTRE.x} ${CENTRE.y}) scale(${isClockwise ? 1 : -1} 1)`}>
        <path d={`M${at(150)}A${RADIUS} ${RADIUS} 0 1 1 ${at(2)}`} stroke="var(--line)" strokeWidth="4" strokeLinecap="round" fill="none" />
        {Array.from({ length: heads }, (_, index) => <path key={index} data-head d="M-1 -5.6L11 0L-1 5.6Z" transform={`translate(${at(6 - index * 48)}) rotate(${112 - index * 48})`} fill="var(--line)" />)}
      </g>
    )
  }
  if ('RLMX'.includes(letter)) {
    const isUp = ('RX'.includes(letter)) !== isBack
    return turns({ x: LEFT + (middle(columns) + 0.5) * cell, y: CENTRE.y + (isUp ? 2 : -2) }, isUp ? -90 : 90)
  }
  const isLeft = ('UY'.includes(letter)) !== isBack
  return turns({ x: CENTRE.x + (isLeft ? 2 : -2), y: TOP + (middle(rows) + 0.5) * cell }, isLeft ? 180 : 0)
}

/** Where the thumb lies decides which finger can reach. Behind the cube it is not seen. */
function Thumb({ side, place, isLit, isNew }: { side: Hand; place: number; isLit: boolean; isNew: boolean }) {
  if (Math.abs(place) > 1) return null
  const x = side === 'left' ? LEFT + 3 : LEFT + SIDE - 17
  const y = place === 0 ? TOP + SIDE / 2 - 3.5 : place === 1 ? TOP - 10 : TOP + SIDE + 2
  return <rect x={x} y={y} width="14" height="7" rx="3.5" fill={isLit ? 'var(--finger)' : 'var(--still)'} stroke={isNew ? 'var(--finger)' : 'var(--line)'} strokeWidth={isNew ? 2.5 : 1} />
}

/** The cube as the solver sees it, the layer that turns with its direction, and what turns it lit in the hands beside it. */
export function HandPicture({ motions, width = 140 }: { motions: Motion[]; width?: number }) {
  const layers = motions.map(({ move }) => layerOf(move))
  const isTurning = (row: number | undefined, column: number, depth: number | undefined) => layers.some((layer) => layer.columns.includes(column)
    && (row === undefined ? layer.rows.includes(0) : layer.rows.includes(row)) && (depth === undefined ? layer.depths.includes(0) : layer.depths.includes(depth)))
  const paint = (isLit: boolean) => (isLit ? 'var(--layer)' : 'var(--cube)')
  const by = (side: Hand) => motions.find(({ hand }) => hand === side)
  const words = motions.map(({ move, text, grip, isBackwards }) => `${move}. ${grip ?? ''} ${text}${move.includes('2') ? `, ${isBackwards ? 'as two primed turns' : 'as two plain turns'}` : ''}.`.replace(/ +/g, ' ')).join(' ')
  const isRotation = motions.every(({ parts }) => !parts.length)
  return (
    <svg viewBox="0 0 140 86" width={width} role="img" aria-label={words} className={colours}>
      <HandShape side="left" motion={by('left')} />
      <HandShape side="right" motion={by('right')} />
      {ALL.flatMap((row) => ALL.map((column) => <polygon key={`t${row}${column}`} points={top(row, column)} fill={paint(isTurning(undefined, column, 2 - row))} stroke="var(--line)" strokeWidth="1.6" strokeLinejoin="round" />))}
      {ALL.flatMap((row) => ALL.map((column) => <polygon key={`f${row}${column}`} points={front(row, column)} fill={paint(isTurning(row, column, undefined))} stroke="var(--line)" strokeWidth="1.6" strokeLinejoin="round" />))}
      {!isRotation && (['left', 'right'] as const).map((side) => <Thumb key={side} side={side} place={motions[0].thumbs[side]} isLit={Boolean(by(side)?.parts.includes('thumb'))} isNew={Boolean(motions[0].grip?.includes(side))} />)}
      {motions.map(({ move, isBackwards }) => <Arrow key={move} move={move} isBackwards={isBackwards} />)}
    </svg>
  )
}

/** Turns made in one motion share a picture. */
export function inOneMotion(motions: Motion[]) {
  return motions.reduce<Motion[][]>((groups, motion) => {
    if (motion.isTogether && groups.length) groups[groups.length - 1].push(motion)
    else groups.push([motion])
    return groups
  }, [])
}

/** An algorithm in the hands, one picture for each motion. `next` is the turn that comes now. */
export function HandStrip({ motions, next }: { motions: Motion[]; next?: number }) {
  let at = 0
  return (
    <ol aria-label="Finger tricks" className={css({ listStyle: 'none', m: '0', p: '6px', bg: 'body', borderRadius: 'card', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '6px' })}>
      {inOneMotion(motions).map((group) => {
        const from = at
        at += group.length
        const isNext = next !== undefined && next >= from && next < at
        return (
          <li key={from} aria-current={isNext ? 'step' : undefined} className={css({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1', px: '2', pt: '2', pb: '2.5', bg: 'container', color: 'ink', borderRadius: 'sticker', _currentStep: { outline: '4px solid', outlineColor: 'face', outlineOffset: '-4px' } })}>
            <strong className={css({ fontSize: 'lg', lineHeight: '1.2', fontWeight: 'bold', wordSpacing: '0.12em' })}>{group.map(({ move }) => move).join(' ')}</strong>
            <HandPicture motions={group} />
          </li>
        )
      })}
    </ol>
  )
}
