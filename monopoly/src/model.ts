import { EigenvalueDecomposition, Matrix } from 'ml-matrix'

export type Tile = { name: string; lines: string[]; color?: string; symbol?: string }
const brown = '#946249', lightBlue = '#8cc6d5', pink = '#d986aa', orange = '#ec9e5e'
const red = '#dc6a5d', yellow = '#eac35b', green = '#69a980', blue = '#578baf'
const tile = (name: string, label: string, color?: string, symbol?: string): Tile => ({ name, lines: label.split('|'), color, symbol })
export const tiles = [
  tile('Go', 'GO', undefined, '←'), tile('Mediterranean Avenue', 'Mediterranean|Ave', brown),
  tile('Community Chest', 'Community|Chest', undefined, '▣'), tile('Baltic Avenue', 'Baltic|Ave', brown),
  tile('Income Tax', 'Income|Tax', undefined, '◇'), tile('Reading Railroad', 'Reading|Railroad', undefined, '▰'),
  tile('Oriental Avenue', 'Oriental|Ave', lightBlue), tile('Chance', 'Chance', undefined, '?'),
  tile('Vermont Avenue', 'Vermont|Ave', lightBlue), tile('Connecticut Avenue', 'Connecticut|Ave', lightBlue),
  tile('Just Visiting', 'JUST|VISITING'), tile('St. Charles Place', 'St. Charles|Place', pink),
  tile('Electric Company', 'Electric|Company', undefined, 'ϟ'), tile('States Avenue', 'States|Ave', pink),
  tile('Virginia Avenue', 'Virginia|Ave', pink), tile('Pennsylvania Railroad', 'Pennsylvania|Railroad', undefined, '▰'),
  tile('St. James Place', 'St. James|Place', orange), tile('Community Chest', 'Community|Chest', undefined, '▣'),
  tile('Tennessee Avenue', 'Tennessee|Ave', orange), tile('New York Avenue', 'New York|Ave', orange),
  tile('Free Parking', 'FREE|PARKING', undefined, 'P'), tile('Kentucky Avenue', 'Kentucky|Ave', red),
  tile('Chance', 'Chance', undefined, '?'), tile('Indiana Avenue', 'Indiana|Ave', red),
  tile('Illinois Avenue', 'Illinois|Ave', red), tile('B&O Railroad', 'B&O|Railroad', undefined, '▰'),
  tile('Atlantic Avenue', 'Atlantic|Ave', yellow), tile('Ventnor Avenue', 'Ventnor|Ave', yellow),
  tile('Water Works', 'Water|Works', undefined, '≈'), tile('Marvin Gardens', 'Marvin|Gardens', yellow),
  tile('Go to Jail', 'GO TO|JAIL', undefined, '→'), tile('Pacific Avenue', 'Pacific|Ave', green),
  tile('North Carolina Avenue', 'N. Carolina|Ave', green), tile('Community Chest', 'Community|Chest', undefined, '▣'),
  tile('Pennsylvania Avenue', 'Pennsylvania|Ave', green), tile('Short Line', 'Short|Line', undefined, '▰'),
  tile('Chance', 'Chance', undefined, '?'), tile('Park Place', 'Park|Place', blue),
  tile('Luxury Tax', 'Luxury|Tax', undefined, '◇'), tile('Boardwalk', 'Boardwalk', blue),
  tile('Jail (first turn)', 'J1'), tile('Jail (second turn)', 'J2'),
]
export const N = tiles.length
export const names = (i: number) => `${String(i).padStart(2, '0')} · ${tiles[i].name}`
export const percent = (p: number) => p > 0 && p < 0.00005 ? '<0.01%' : `${(p * 100).toFixed(2)}%`

const chance = new Set([7, 22, 36])
const chest = new Set([2, 17, 33])
const after = (tile: number, stops: number[]) => stops.find(stop => stop > tile) ?? stops[0]

type Effect = { to: number; cards: number; note: string }
export function effects(landing: number): Effect[] {
  if (landing === 30) return [{ to: 40, cards: 1, note: 'Go to Jail sends you directly to Jail.' }]
  if (chance.has(landing)) return [
    { to: landing, cards: 7, note: 'Chance: no movement card.' },
    { to: 0, cards: 1, note: 'Chance: advance to Go.' },
    { to: 24, cards: 1, note: 'Chance: advance to Illinois Avenue.' },
    { to: 11, cards: 1, note: 'Chance: advance to St. Charles Place.' },
    { to: landing - 3, cards: 1, note: 'Chance: go back three spaces.' },
    { to: 40, cards: 1, note: 'Chance: go to Jail.' },
    { to: 5, cards: 1, note: 'Chance: advance to Reading Railroad.' },
    { to: 39, cards: 1, note: 'Chance: advance to Boardwalk.' },
    { to: after(landing, [5, 15, 25, 35]), cards: 1, note: 'Chance: advance to the nearest railroad.' },
    { to: after(landing, [12, 28]), cards: 1, note: 'Chance: advance to the nearest utility.' },
  ]
  if (chest.has(landing)) return [
    { to: landing, cards: 15, note: 'Community Chest: no movement card.' },
    { to: 0, cards: 1, note: 'Community Chest: advance to Go.' },
    { to: 40, cards: 1, note: 'Community Chest: go to Jail.' },
  ]
  return [{ to: landing, cards: 1, note: '' }]
}

export const dicePdf = (() => {
  const sums = Array<number>(36).fill(0)
  let jail = 0
  function walk(total: number, doubles: number, weight: number) {
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) {
      if (a !== b) sums[total + a + b] += weight / 36
      else if (doubles === 2) jail += weight / 36
      else walk(total + a + b, doubles + 1, weight / 36)
    }
  }
  walk(0, 0, 1)
  return { sums, jail }
})()

// Matrix convention: destination rows, origin columns.
const emptyMatrix = () => Array.from({ length: N }, () => Array<number>(N).fill(0))
export const BOARD_SIZE = 40
export const diceOnly = Array.from({ length: BOARD_SIZE }, (_, to) => Array.from({ length: BOARD_SIZE }, (_, from) =>
  dicePdf.sums[(to - from + BOARD_SIZE) % BOARD_SIZE] ?? 0,
))
export const diceAndJail = (() => {
  const matrix = emptyMatrix()
  for (let to = 0; to < BOARD_SIZE; to++) {
    for (let from = 0; from < BOARD_SIZE; from++) matrix[to][from] = diceOnly[to][from]
    matrix[40][to] = dicePdf.jail
  }
  for (const row of matrix) row[40] = row[41] = row[10] / 6
  matrix[41][40] += 5 / 6
  matrix[10][41] += 5 / 6
  return matrix
})()

export const boardAdjustment = (() => {
  const matrix = emptyMatrix()
  function add(original: number, landing: number, probability: number) {
    const outcomes = effects(landing)
    const count = outcomes.reduce((sum, outcome) => sum + outcome.cards, 0)
    for (const { to, cards } of outcomes) {
      const p = probability * cards / count
      if (chance.has(landing) && chest.has(to)) add(original, to, p)
      else matrix[to][original] += p
    }
  }
  for (let i = 0; i < N; i++) add(i, i, 1)
  return matrix
})()

export const T = boardAdjustment.map(row => tiles.map((_, from) =>
  row.reduce((p, adjustment, landing) => p + adjustment * diceAndJail[landing][from], 0),
))

export function apply(vector: number[]) {
  return T.map(row => row.reduce((sum, probability, from) => sum + probability * vector[from], 0))
}
export function distribution(from: number, turns: number) {
  let vector = Array.from({ length: N }, (_, i) => Number(i === from))
  for (let turn = 0; turn < turns; turn++) vector = apply(vector)
  return vector
}
function analyzeSpectrum() {
  const { realEigenvalues, imaginaryEigenvalues, eigenvectorMatrix } = new EigenvalueDecomposition(new Matrix(T))
  const eigenvalues = realEigenvalues.map((re, i) => ({ re, im: imaginaryEigenvalues[i] }))
  const fixed = eigenvalues.reduce((best, { re, im }, i) =>
    Math.hypot(re - 1, im) < Math.hypot(eigenvalues[best].re - 1, eigenvalues[best].im) ? i : best, 0)
  const vector = eigenvectorMatrix.getColumn(fixed)
  const mass = vector.reduce((a, b) => a + b, 0)
  const normalized = vector.map(p => p / mass).map(p => Math.abs(p) < 1e-14 ? 0 : p)
  const nextLargest = Math.max(...eigenvalues.filter((_, i) => i !== fixed).map(({ re, im }) => Math.hypot(re, im)))
  return { normalized, nextLargest, eigenvalues }
}
export const spectrum = analyzeSpectrum()
export const stationary = spectrum.normalized

export type DicePair = [number, number]
export type TurnEvent = { kind: 'roll'; pair: DicePair; total: number } | { kind: 'notice'; text: string } | { kind: 'move'; from: number; to: number; direct?: boolean }
export type Turn = { from: number; to: number; rolls: DicePair[]; total: number; note: string; events: TurnEvent[] }
export function rollTurn(from: number, rng = Math.random, diceOnly = false): Turn {
  const die = () => 1 + Math.floor(rng() * 6)
  const pair = (): DicePair => [die(), die()]
  const rolls: DicePair[] = []
  const events: TurnEvent[] = []
  const notice = (text: string) => { events.push({ kind: 'notice', text }) }
  const move = (from: number, to: number, direct = false) => { if (from !== to) events.push({ kind: 'move', from, to, direct }) }
  let origin = from
  if (from >= 40) {
    const check = pair()
    rolls.push(check)
    events.push({ kind: 'roll', pair: check, total: 0 })
    if (check[0] !== check[1]) {
      const to = from === 40 ? 41 : 10
      const note = from === 40 ? 'No doubles: wait another turn in Jail.' : 'No doubles: move to Just Visiting.'
      notice(note); move(from, to, true)
      return { from, to, rolls, total: 0, note, events }
    }
    notice('Doubles: leave Jail and roll for movement.'); move(from, 10, true)
    origin = 10
  }
  const released = from >= 40 ? 'Doubles release you from Jail. ' : ''
  let total = 0
  for (let i = 0; i < 3; i++) {
    const [a, b] = pair()
    const thirdDouble = i === 2 && a === b
    rolls.push([a, b])
    total = thirdDouble ? 0 : total + a + b
    events.push({ kind: 'roll', pair: [a, b], total })
    if (a !== b) break
    if (thirdDouble) {
      if (diceOnly) {
        const note = 'Three doubles: Jail is outside the dice-only matrix.'
        notice(note)
        return { from, to: from, rolls, total, note, events }
      }
      const note = 'Three doubles: no advance; go straight to Jail.'
      notice(note); move(origin, 40, true)
      return { from, to: 40, rolls, total, note: released + note, events }
    }
    notice('Doubles: roll again.')
  }
  const landing = (origin + total) % 40
  function draw(at: number): Effect {
    const deck = effects(at)
    if (deck.length === 1) return deck[0]
    let card = Math.floor(rng() * deck.reduce((sum, outcome) => sum + outcome.cards, 0))
    return deck.find(outcome => (card -= outcome.cards) < 0)!
  }
  move(origin, landing)
  if (diceOnly) return { from, to: landing, rolls, total, note: `Rolled ${total}.`, events }
  function resolve(at: number) {
    if (chance.has(at) || chest.has(at)) notice(`Draw ${chance.has(at) ? 'a Chance' : 'a Community Chest'} card…`)
    const outcome = draw(at)
    if (outcome.note) notice(outcome.note)
    move(at, outcome.to, true)
    return outcome
  }
  const { to, note } = resolve(landing)
  const follow = chance.has(landing) && chest.has(to) ? resolve(to) : null
  return { from, to: follow?.to ?? to, rolls, total, note: `${released}Rolled ${total}. ${note} ${follow?.note ?? ''}`.trim(), events }
}

// First-step equations for a fixed target, solved with pivoted elimination.
const travelCache = new Map<number, number[]>()
export function travelTo(target: number): number[] {
  const cached = travelCache.get(target)
  if (cached) return cached
  // The chain never ends a turn on Go to Jail.
  if (target === 30) return tiles.map((_, i) => i === target ? 0 : Infinity)
  const states = tiles.map((_, i) => i).filter(i => i !== target)
  const m = states.length
  const system = states.map(from => [...states.map(via => Number(from === via) - T[via][from]), 1])
  for (let i = 0; i < m; i++) {
    let pivot = i
    for (let r = i + 1; r < m; r++) if (Math.abs(system[r][i]) > Math.abs(system[pivot][i])) pivot = r
    ;[system[i], system[pivot]] = [system[pivot], system[i]]
    const scale = system[i][i]
    for (let c = i; c <= m; c++) system[i][c] /= scale
    for (let r = 0; r < m; r++) if (r !== i) {
      const factor = system[r][i]
      for (let c = i; c <= m; c++) system[r][c] -= factor * system[i][c]
    }
  }
  const times = Array<number>(N).fill(0)
  states.forEach((from, i) => { times[from] = system[i][m] })
  travelCache.set(target, times)
  return times
}
