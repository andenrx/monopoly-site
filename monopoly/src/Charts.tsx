import { scaleBand, scaleLinear, scaleSequential } from 'd3'
import { useCallback, useEffect, useRef, useState } from 'react'
import { diceOnly, dicePdf, names, N, percent, rollTurn, T } from './model'
import { Die, randomDie } from './Die'
import type { Edge } from './Board'
import { StateAxis, stateX, VECTOR_LEFT, VECTOR_STEP, VECTOR_WIDTH } from './StateVector'

const oneDie = Array.from({ length: 6 }, (_, i) => ({ label: String(i + 1), p: 1 / 6 }))
const twoDice = Array.from({ length: 11 }, (_, i) => ({ label: String(i + 2), p: (6 - Math.abs(5 - i)) / 36 }))
export const doubles = [...dicePdf.sums.slice(3).map((p, i) => ({ label: String(i + 3), p })), { label: 'Jail', p: dicePdf.jail }]
const diceStages = [
  { title: 'Roll one die', subtitle: 'Six faces, all equally likely', data: oneDie, axis: 'FACE VALUE', note: 'Each face has a 1 in 6 chance.' },
  { title: 'Add a second die', subtitle: 'More pairs make the middle sums', data: twoDice, axis: 'SUM OF TWO DICE', note: 'Six of the 36 ordered pairs add to seven, but only one adds to two.' },
  { title: 'Reroll on doubles', subtitle: 'The full Monopoly turn', data: doubles, axis: 'DISTANCE BEFORE TILE EFFECTS', note: `A double adds to the total and earns another roll. Three doubles send you to Jail instead (${percent(dicePdf.jail)}).` },
]
const diceStepId = (i: number) => `dice-step-${i + 1}`
export function DiceChart() {
  const [current, setCurrent] = useState(0)
  const sequence = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const steps = Array.from(sequence.current!.querySelectorAll('.dice-step'))
    let frame = 0
    function update() {
      frame = 0
      const readingLine = document.documentElement.clientHeight * .47
      let active = 0
      for (let i = 1; i < steps.length; i++) if (steps[i].getBoundingClientRect().top <= readingLine) active = i
      setCurrent(active)
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(update) }
    const resize = new ResizeObserver(schedule)
    resize.observe(sequence.current!)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    schedule()
    return () => { cancelAnimationFrame(frame); resize.disconnect(); window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule) }
  }, [])
  return <div className="dice-sequence" ref={sequence}>
    <aside className="dice-outline" aria-label="Dice walkthrough steps">
      <p className="eyebrow">Follow the rolls</p>
      <ol>{diceStages.map((stage, i) => <li key={stage.title}><a href={`#${diceStepId(i)}`} aria-current={i === current ? 'step' : undefined}><span>0{i + 1}</span>{stage.title}</a></li>)}</ol>
    </aside>
    <div className="dice-stages">{diceStages.map((stage, i) => <div className="dice-step" id={diceStepId(i)} key={stage.title}><DiceStage stage={stage} index={i} /></div>)}</div>
  </div>
}
function DiceStage({ stage, index }: { stage: typeof diceStages[number]; index: number }) {
  const { data, title, subtitle, axis, note } = stage
  const [result, setResult] = useState<number>()
  const [inspect, setInspect] = useState<number>()
  const reading = data[inspect ?? result ?? -1]
  const onResult = useCallback((label?: string) => setResult(label === undefined ? undefined : data.findIndex(item => item.label === label)), [data])
  const compact = index < 2, width = compact ? 540 : 885, plot = compact ? 173 : 204
  const x = scaleBand<string>().domain(data.map(d => d.label)).range([64, width - 14]).padding(compact ? .4 : .25)
  const y = scaleLinear().domain([0, .2]).range([plot, 14])
  return <div className={`card chart-card ${compact ? 'compact-dice' : 'doubles-dice'}`}>
    <div className="chart-top"><div><span className="eyebrow">0{index + 1} · {subtitle}</span><h3>{title}</h3></div>
      <div className="chart-reading"><strong>{reading ? percent(reading.p) : '—'}</strong><span>{!reading ? 'probability' : reading.label === 'Jail' ? 'sent to Jail' : compact ? `${index === 0 ? 'face' : 'sum'} ${reading.label}` : `${reading.label} spaces`}</span></div></div>
    <DiceExample index={index} onResult={onResult} />
    <div className="chart-scroll"><svg className="dice-chart" viewBox={`0 0 ${width} ${plot + 59}`} role="group" aria-label={`${title}: probability distribution`}>
      {[0, .05, .1, .15, .2].map(p => <g key={p} aria-hidden="true"><line x1="54" x2={width - 12} y1={y(p)} y2={y(p)} className="chart-gridline" /><text x="45" y={y(p) + 4} textAnchor="end" className="axis-text">{Math.round(p * 100)}%</text></g>)}
      {data.map(({ label, p }, i) => {
        const left = x(label)!, barWidth = x.bandwidth()
        return <g className={`dice-bar${i === result ? ' rolled' : ''}`} data-outcome={label} key={label} role="button" tabIndex={0} aria-label={`${label === 'Jail' ? 'Jail' : compact ? label : `${label} spaces`}: ${percent(p)}`}
          onMouseEnter={() => setInspect(i)} onMouseLeave={() => setInspect(undefined)} onFocus={() => setInspect(i)} onBlur={() => setInspect(undefined)} onClick={() => setInspect(i)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setInspect(i) } }}>
          <rect className="bar-hit" x={left - 2} y="10" width={barWidth + 4} height={plot - 10} fill="transparent" />
          <rect className="bar-fill" x={left} y={y(p)} width={barWidth} height={plot - y(p)} rx="2" />
          <text className="axis-text" x={left + barWidth / 2} y={plot + 21} textAnchor="middle">{label}</text>
        </g>
      })}
      <text x={(64 + width) / 2} y={plot + 49} textAnchor="middle" className="axis-title">{axis}</text>
    </svg></div>
    <div className="chart-note">{note}</div>
  </div>
}

function DiceExample({ index, onResult }: { index: number; onResult: (label?: string) => void }) {
  const [pairs, setPairs] = useState<number[][]>([])
  const [shuffling, setShuffling] = useState<number[]>()
  const [label, setLabel] = useState<string>()
  const root = useRef<HTMLDivElement>(null)
  const introduced = useRef(false)
  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const count = index === 0 ? 1 : 2
    let inView = false, running = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let shuffle: ReturnType<typeof setInterval> | undefined
    function stop() { clearTimeout(timer); clearInterval(shuffle); running = false }
    function play() {
      const turn = index === 2 && introduced.current ? rollTurn(0) : null
      const rolls: number[][] = turn?.rolls ?? (index === 2 ? [[2, 2], [3, 4]] : [Array.from({ length: count }, randomDie)])
      const outcome = turn?.total === 0 ? 'Jail' : String(rolls.flat().reduce((sum, value) => sum + value, 0))
      setPairs([]); setLabel(undefined); onResult(undefined)
      function step(i: number) {
        const flicker = () => setShuffling(Array.from({ length: count }, randomDie))
        flicker(); shuffle = setInterval(flicker, 85)
        timer = setTimeout(() => {
          clearInterval(shuffle); setShuffling(undefined); setPairs(rolls.slice(0, i + 1))
          if (i + 1 < rolls.length) timer = setTimeout(() => step(i + 1), 1200)
          else { introduced.current = true; setLabel(outcome); onResult(outcome); timer = setTimeout(play, 3000) }
        }, 500)
      }
      step(0)
    }
    function update() {
      if (motion.matches) {
        stop()
        const example = index === 0 ? [[4]] : index === 1 ? [[3, 4]] : [[2, 2], [3, 4]]
        const outcome = String(example.flat().reduce((sum, value) => sum + value, 0))
        setShuffling(undefined); setPairs(example); setLabel(outcome); onResult(outcome)
      } else if (inView && !document.hidden) {
        if (!running) { running = true; play() }
      } else if (running) {
        stop(); setPairs([]); setShuffling(undefined); setLabel(undefined); onResult(undefined)
      }
    }
    const observer = new IntersectionObserver(([entry]) => { inView = entry.intersectionRatio >= .5; update() }, { threshold: .5 })
    observer.observe(root.current!)
    motion.addEventListener('change', update)
    document.addEventListener('visibilitychange', update)
    update()
    return () => { observer.disconnect(); stop(); motion.removeEventListener('change', update); document.removeEventListener('visibilitychange', update) }
  }, [index, onResult])
  const shown = [...pairs, ...(shuffling ? [shuffling] : [])]
  return <div className="dice-example" ref={root}>
    <div className="dice-example-result"><div className="dice-history" aria-label="Example dice">
      {(shown.length ? shown : [index === 0 ? [1] : [1, 3]]).map((pair, i) => <div key={i} className="dice-pair">{pair.map((value, j) => <Die key={j} value={value} />)}</div>)}
    </div><span className="example-outcome">{label === 'Jail' ? 'Three doubles → Jail' : label ? `Result: ${label}` : pairs.length > 0 ? 'Doubles → roll again' : 'Example roll'}</span></div>
  </div>
}

const axis = Array.from({ length: N }, (_, i) => i)
const matrixColors = scaleSequential([0, Math.sqrt(.25)], t => {
  const stops = [[247, 240, 220], [238, 176, 121], [180, 62, 42], [74, 27, 26]]
  const x = Math.min(Math.max(t, 0), 1) * 3, i = Math.min(2, Math.floor(x))
  return `rgb(${stops[i].map((v, c) => Math.round(v + (stops[i + 1][c] - v) * (x - i))).join(',')})`
})
export const matrixColor = (p: number) => !p ? '#eee9dd' : matrixColors(Math.sqrt(p))
const matrixCells = (matrix: number[][]) => matrix.flatMap((row, to) => row.map((p, from) => ({ from, to, p, color: matrixColor(p) })))
const baselineCells = matrixCells(diceOnly), fullCells = matrixCells(T)
export function MatrixChart({ baseline, readoutId, origin, pinned, preview, onPreview, onLock }: {
  baseline: boolean; readoutId: string; origin: number; pinned?: Edge; preview?: Edge; onPreview: (edge?: Edge) => void; onLock: (edge: Edge) => void;
}) {
  const edge = preview ?? pinned ?? { from: origin, to: 0 }
  const squares = baseline ? baselineCells : fullCells
  const count = baseline ? diceOnly.length : N
  const offset = 36, size = 491.4 / count, end = offset + size * count
  return <svg className="matrix-chart" viewBox="0 0 541 541" role="application" tabIndex={0}
    aria-label={`${baseline ? 'Dice-only' : 'Full'} transition matrix. Use arrow keys to inspect cells, then Enter to pin a transition.`} aria-describedby={readoutId}
    onMouseLeave={() => onPreview()}
    onKeyDown={event => {
      const directions: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
      if (directions[event.key]) {
        event.preventDefault()
        const [dx, dy] = directions[event.key], clamp = (n: number) => Math.max(0, Math.min(count - 1, n))
        onPreview({ from: clamp(edge.from + dx), to: clamp(edge.to + dy) })
      } else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onLock(edge) }
      else if (event.key === 'Escape') onPreview()
    }}>
    <text className="axis-title" x={(offset + end) / 2} y="14" textAnchor="middle">FROM · STARTING SPACE</text>
    <text className="axis-title" transform={`translate(12 ${(offset + end) / 2}) rotate(-90)`} textAnchor="middle">TO · ENDING SPACE</text>
    {axis.slice(0, count).map(i => <g key={i} aria-hidden="true" className="matrix-index" textAnchor="middle"><text x={offset + (i + .5) * size} y="30">{i}</text><text x="26" y={offset + (i + .5) * size + 2.6}>{i}</text></g>)}
    {squares.map(({ from, to, color, p }) => <rect key={from + N * to} x={offset + from * size} y={offset + to * size} width={size} height={size}
      fill={color} stroke="#fffaf0" strokeWidth=".42" data-from={from} data-to={to} aria-label={`${names(from)} to ${names(to)}: ${percent(p)}`}
      onMouseEnter={() => onPreview({ from, to })} onClick={() => onLock({ from, to })} />)}
    <g pointerEvents="none" fill="none" aria-hidden="true">
      <rect data-origin-column={origin} x={offset + origin * size} y={offset} width={size} height={size * count} fill="#ad442d18" stroke="var(--accent-dark)" strokeWidth="1.4" />
      {pinned && <rect data-pinned-cell={`${pinned.from},${pinned.to}`} x={offset + pinned.from * size} y={offset + pinned.to * size} width={size} height={size} fill="none" stroke="var(--accent-dark)" strokeWidth="2.5" />}
      {preview && <>
        <rect x={offset + preview.from * size} y={offset} width={size} height={size * count} stroke="#2b382d" strokeWidth=".8" />
        <rect x={offset} y={offset + preview.to * size} width={size * count} height={size} stroke="#2b382d" strokeWidth=".8" />
        <rect x={offset + preview.from * size} y={offset + preview.to * size} width={size} height={size} stroke="#fffaf0" strokeWidth="3" />
        <rect x={offset + preview.from * size} y={offset + preview.to * size} width={size} height={size} stroke="#26362d" strokeWidth="1.5" />
      </>}
    </g>
  </svg>
}

export const heatColor = scaleLinear<string>().domain([0, .16, .45, .73, 1]).range(['#f8f2de', '#f7db9c', '#ecac68', '#db8052', '#ca6348']).clamp(true)

export function HeatBars({ values, cap, active, onHover, onPick }: {
  values: number[]; cap: number; active: number; onHover: (i?: number) => void; onPick: (i: number) => void;
}) {
  const top = 22, bottom = 144
  const y = scaleLinear().domain([0, cap]).range([bottom, top])
  const ticks = [...y.ticks(4).filter(tick => tick < cap - 1e-9), cap]
  return <svg className="vector-svg probability-bars" viewBox={`0 0 ${VECTOR_WIDTH} 185`} role="group" aria-label="Landing probabilities in flattened board order">
    <text x={VECTOR_LEFT} y="12" className="axis-title">LANDING PROBABILITY</text>
    {ticks.map(p => <g key={p} aria-hidden="true">
      <line x1={VECTOR_LEFT} x2={stateX(N)} y1={y(p)} y2={y(p)} className="chart-gridline" />
      <text x={VECTOR_LEFT - 6} y={y(p) + 3} textAnchor="end" className="axis-text">{Number((100 * p).toFixed(2))}%</text>
    </g>)}
    {values.map((p, i) => <g className={`probability-bar${i === active ? ' active' : ''}`} key={i} data-probability-state={i}>
      <rect className="bar-guide" x={stateX(i)} y={top} width={VECTOR_STEP - 2} height={bottom - top} fill="transparent"
        onMouseEnter={() => onHover(i)} onMouseLeave={() => onHover()} onClick={() => onPick(i)} />
      <rect className="bar-mark" x={stateX(i) + 2} y={y(p)} width={VECTOR_STEP - 6} height={bottom - y(p)} rx="1" fill={heatColor(p / cap)} />
    </g>)}
    <StateAxis y={bottom + 5} active={active} values={values} onHover={onHover} onPick={onPick} />
  </svg>
}