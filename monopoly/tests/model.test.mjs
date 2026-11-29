import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

async function loadTS(path) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
  const resolvable = outputText.replace(/from 'ml-matrix'/, `from ${JSON.stringify(import.meta.resolve('ml-matrix'))}`)
  return import(`data:text/javascript;base64,${Buffer.from(resolvable).toString('base64')}`)
}
const { N, T, BOARD_SIZE, diceOnly, diceAndJail, boardAdjustment, dicePdf, effects, stationary, spectrum, distribution, apply, rollTurn, travelTo } = await loadTS('../src/model.ts')
const { center, pathPoints, edgePath } = await loadTS('../src/boardGeometry.ts')
const sum = values => values.reduce((a, b) => a + b, 0)
const near = (a, b, tol = 1e-10) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`)
const rolls = (...values) => () => values.shift()

test('dice PDF conserves mass and has the expected endpoints', () => {
  near(sum(dicePdf.sums) + dicePdf.jail, 1)
  near(dicePdf.jail, 1 / 216)
  near(dicePdf.sums[3], 2 / 36)
  assert.equal(dicePdf.sums[2], 0)
  assert.ok(dicePdf.sums[35] > 0)
  assert.equal(dicePdf.sums.indexOf(Math.max(...dicePdf.sums)), 7)
})

test('copying, shifting and wrapping the dice vector yields the exact baseline block', () => {
  const block = Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(0))
  for (let from = 0; from < BOARD_SIZE; from++) {
    dicePdf.sums.forEach((p, roll) => { block[(from + roll) % BOARD_SIZE][from] += p })
  }
  assert.deepEqual(diceOnly, block)
  assert.deepEqual(diceAndJail.slice(0, BOARD_SIZE).map(row => row.slice(0, BOARD_SIZE)), block)
})

test('dice-and-Jail baseline wraps and the board adjustment redirects probabilities', () => {
  for (const matrix of [diceAndJail, boardAdjustment]) {
    for (let from = 0; from < N; from++) near(sum(matrix.map(row => row[from])), 1)
  }
  near(diceAndJail[6][39], dicePdf.sums[7])
  near(diceAndJail[40][0], dicePdf.jail)
  near(diceAndJail[41][40], 5 / 6)
  near(boardAdjustment[40][30], 1)
  near(boardAdjustment[7][7], 7 / 16)
  near(T[7][0], diceAndJail[7][0] * 7 / 16)
  assert.ok(diceAndJail[30][24] > 0)
  assert.equal(T[30][24], 0)
})

test('42-state transition columns sum to one and resolve special spaces', () => {
  assert.equal(T.length, N)
  T.forEach(row => { assert.equal(row.length, N); assert.ok(row.every(p => p >= 0)) })
  for (let from = 0; from < N; from++) near(sum(T.map(row => row[from])), 1)
  assert.ok(T[30].every(p => p === 0))
  near(T[41][40], 5 / 6)
  near(T[10][41], 5 / 6 + T[10][10] / 6)
  assert.deepEqual([7, 22, 36].map(i => effects(i)[4].to), [4, 19, 33])
  // From tile 30 you can reach Chest 33 directly, or via Chance 36.
  near(T[33][30], (dicePdf.sums[3] + dicePdf.sums[6] / 16) * 15 / 17)
})

test('turn sampler agrees with model branches', () => {
  assert.equal(rollTurn(0, rolls(.34, .51, 0)).to, 7)
  assert.equal(rollTurn(0, rolls(.34, .51, 10.1 / 16)).to, 4)
  assert.equal(rollTurn(30, rolls(.17, .51, 10.1 / 16, 16.1 / 17)).to, 40)
  assert.equal(rollTurn(0, rolls(0, 0, 0, 0, 0, 0)).to, 40)
  assert.equal(rollTurn(40, rolls(0, .2)).to, 41)
  assert.equal(rollTurn(41, rolls(0, .2)).to, 10)
  assert.equal(rollTurn(40, rolls(0, 0, 0, .2)).to, 13)
})

test('dice-only turns skip board effects and don’t pin three doubles as a board move', () => {
  const chance = rollTurn(0, rolls(.34, .51), true)
  assert.equal(chance.to, 7)
  assert.ok(diceOnly[chance.to][chance.from] > 0)
  assert.deepEqual(chance.events.map(event => event.kind), ['roll', 'move'])
  const jail = rollTurn(0, rolls(0, 0, 0, 0, 0, 0), true)
  assert.equal(jail.total, 0)
  assert.ok(!jail.events.some(event => event.kind === 'move'))
})

test('turn events show running dice totals and split card moves from dice moves', () => {
  const turn = rollTurn(0, rolls(0, 0, .34, .2, 10.1 / 16))
  assert.deepEqual(turn.events.map(event => event.kind), ['roll', 'notice', 'roll', 'move', 'notice', 'notice', 'move'])
  assert.deepEqual(turn.events.filter(event => event.kind === 'roll').map(event => event.total), [2, 7])
  assert.deepEqual(turn.events.filter(event => event.kind === 'move').map(({ from, to, direct }) => [from, to, direct]), [[0, 7, false], [7, 4, true]])
  assert.equal(turn.to, 4)
})

test('turn distributions converge to the same normalized fixed point', () => {
  near(sum(stationary), 1)
  assert.ok(stationary.every(p => p >= 0))
  assert.equal(spectrum.eigenvalues.filter(({ re, im }) => Math.hypot(re - 1, im) < 1e-10).length, 1)
  assert.ok(spectrum.nextLargest < 1)
  assert.equal(distribution(24, 0)[24], 1)
  assert.deepEqual(distribution(3, 1), T.map(row => row[3]))
  for (const vector of [apply(stationary), distribution(0, 300), distribution(40, 300)]) {
    vector.forEach((p, i) => near(p, stationary[i]))
  }
})

test('forward paths wrap around Go and distinguish Jail states', () => {
  const longPath = pathPoints({ from: 5, to: 3 })
  assert.deepEqual(longPath.slice(2, 6), [[100, 500], [100, 100], [500, 100], [500, 500]])
  assert.equal(pathPoints({ from: 3, to: 5 }).length, 4)
  assert.deepEqual(pathPoints({ from: 40, to: 41 }), [center(40), center(41)])
  assert.ok(edgePath({ from: 24, to: 24 }).includes('C'))
  for (let from = 0; from < N; from++) for (let to = 0; to < N; to++) {
    assert.doesNotMatch(edgePath({ from, to }), /NaN|Infinity/)
  }
})

test('expected hitting times satisfy their first-step equations', () => {
  for (let target = 0; target < N; target++) {
    const h = travelTo(target)
    assert.equal(h[target], 0)
    for (let from = 0; from < N; from++) if (from !== target) {
      if (target === 30) assert.equal(h[from], Infinity)
      else {
        assert.ok(h[from] > 0)
        near(h[from], 1 + sum(T.map((row, via) => row[from] * h[via])), 1e-8)
      }
    }
  }
})
