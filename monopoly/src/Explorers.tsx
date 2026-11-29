import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Board } from './Board'
import { Die, randomDie } from './Die'
import type { Edge } from './Board'
import { HeatBars, heatColor, MatrixChart, matrixColor } from './Charts'
import { revealState } from './StateVector'
import { diceOnly, distribution, names, percent, rollTurn, stationary, T, tiles, travelTo } from './model'
import type { DicePair } from './model'

export function Icon({ type, size = 20 }: { type: 'dice' | 'arrow' | 'down' | 'redo' | 'target'; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {type === 'dice' && <><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01" strokeWidth="2.9" /></>}
    {type === 'arrow' && <path d="M4 12h15m-6-6 6 6-6 6" />}
    {type === 'down' && <path d="M12 4v15m-6-6 6 6 6-6" />}
    {type === 'redo' && <path d="M4 4v6h6m-5.6-.4A8 8 0 1 1 4 16" />}
    {type === 'target' && <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r=".5" /></>}
  </svg>
}

type SectionHeadingProps = { id: string; number: string; kicker?: string; title: string; intro?: ReactNode }
export function SectionHeading({ id, number, kicker, title, intro }: SectionHeadingProps) {
  return <header className="section-head"><div className="section-number">{number}</div><div>
    {kicker && <p className="eyebrow">{kicker}</p>}<h2 id={`${id}-title`}>{title}</h2>{intro && <p className="section-intro">{intro}</p>}
  </div></header>
}
export function Section({ children, ...heading }: SectionHeadingProps & { children: ReactNode }) {
  return <section className="chapter" id={heading.id} aria-labelledby={`${heading.id}-title`}>
    <SectionHeading {...heading} />
    {children}
  </section>
}

function ChosenTile({ label, value }: { label: string; value: number }) {
  return <div className="chosen-tile"><span className="eyebrow">{label}</span><strong>{names(value)}</strong></div>
}
const rollMs = 500, moveMs = 500, noticeMs = 620, rerollPauseMs = 1200, restMs = 3000
const randomFaces = (): DicePair => [randomDie(), randomDie()]
function useTurnDemo(diceOnly = false) {
  const [busy, setBusy] = useState(false)
  const [edge, setEdge] = useState<Edge>()
  const [moving, setMoving] = useState(false)
  const [total, setTotal] = useState(0)
  const [notice, setNotice] = useState('')
  const [position, setPosition] = useState(0)
  const [origin, setOrigin] = useState(0)
  const [result, setResult] = useState<Edge>()
  const finished = useRef(true)
  const lastLanding = useRef(0)
  const [faces, setFaces] = useState<DicePair>()
  const [settled, setSettled] = useState<DicePair[]>([])
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [visible, setVisible] = useState(false)
  const demo = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const shuffle = useRef<ReturnType<typeof setInterval> | undefined>(undefined)
  const clearRoll = useCallback(() => { clearTimeout(timer.current); clearInterval(shuffle.current) }, [])
  useEffect(() => clearRoll, [clearRoll])
  useEffect(() => {
    const node = demo.current
    if (!node) return
    let inView = false
    function update() { setVisible(inView && !document.hidden) }
    const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting && entry.intersectionRatio >= 0.18; update() }, { threshold: 0.18 })
    observer.observe(node)
    document.addEventListener('visibilitychange', update)
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', update) }
  }, [])
  const roll = useCallback(function play(repeat = false) {
    clearRoll()
    const next = rollTurn(lastLanding.current, Math.random, diceOnly)
    finished.current = false
    setPosition(next.from); setOrigin(next.from); setResult(undefined)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    setBusy(true); setMoving(false); setEdge(undefined); setTotal(0); setNotice(''); setSettled([]); setFaces(undefined)
    function step(index: number) {
      const event = next.events[index]
      const advance = () => step(index + 1)
      if (!event) {
        lastLanding.current = next.to
        finished.current = true
        if (!(diceOnly && next.total === 0)) setResult({ from: next.from, to: next.to })
        setBusy(false)
        if (repeat) timer.current = setTimeout(() => play(true), restMs)
      } else if (event.kind === 'roll') {
        setNotice(''); setEdge(undefined)
        if (!reduced) {
          setFaces(randomFaces())
          shuffle.current = setInterval(() => setFaces(randomFaces()), 78)
        }
        timer.current = setTimeout(() => {
          clearInterval(shuffle.current); setFaces(undefined); setSettled(pairs => [...pairs, event.pair]); setTotal(event.total); advance()
        }, rollMs)
      } else if (event.kind === 'notice') {
        setNotice(event.text)
        timer.current = setTimeout(advance, next.events[index + 1]?.kind === 'roll' ? rerollPauseMs : noticeMs)
      } else {
        if (index === next.events.length - 1) setResult({ from: next.from, to: next.to })
        setEdge(event); setMoving(true)
        timer.current = setTimeout(() => { setPosition(event.to); setMoving(false); advance() }, moveMs)
      }
    }
    step(0)
  }, [clearRoll, diceOnly])
  useEffect(() => {
    if (paused || !visible) return
    roll(true)
    return () => {
      clearRoll()
      if (!finished.current) {
        setPosition(lastLanding.current); setOrigin(lastLanding.current); setResult(undefined); setMoving(false); setBusy(false)
        setEdge(undefined); setNotice(''); setTotal(0); setFaces(undefined); setSettled([])
      }
    }
  }, [clearRoll, paused, roll, visible])
  function startAt(i: number) {
    clearRoll(); finished.current = true; setPaused(true); lastLanding.current = i
    setPosition(i); setOrigin(i); setResult(undefined); setEdge(undefined); setMoving(false); setBusy(false)
    setNotice(''); setTotal(0); setFaces(undefined); setSettled([])
  }
  return { demo, busy, edge, moving, total, notice, position, origin, result, faces, settled, paused, setPaused, roll, startAt }
}

type TurnDemo = ReturnType<typeof useTurnDemo>
function RollControls({ demo, onStart }: { demo: TurnDemo; onStart?: () => void }) {
  const { settled, faces, paused, total, notice, busy, roll, setPaused } = demo
  return <>
      <div className="roll-log">
        <div className="roll-readout"><div className="dice-history" aria-label="Rolls this turn">
          {[...settled, ...(faces ? [faces] : [])].map(([a, b], i) => <div className="dice-pair" key={i} aria-label={`Roll ${i + 1}`}><Die value={a} /><Die value={b} /></div>)}
        </div><div aria-live={paused ? 'polite' : 'off'}><span className="eyebrow">Dice movement</span><strong>{total} <small>spaces</small></strong></div></div>
        <p aria-live={paused ? 'polite' : 'off'}>{notice}</p>
      </div>
      <div className="demo-actions">
        <button type="button" className="button" onClick={() => { if (paused) onStart?.(); setPaused(!paused) }}>{paused ? 'Play animation' : 'Pause animation'}</button>
        {paused && <button type="button" className="button primary" onClick={() => { onStart?.(); roll() }} disabled={busy}><Icon type="dice" /> Roll once</button>}
      </div>
  </>
}

export function TurnExplorer() {
  const demo = useTurnDemo()
  const { moving, edge, position } = demo
  return <div className="card explorer demo" ref={demo.demo}>
    <div className="board-frame"><Board token={moving ? edge!.to : position}
      moveToken={moving} edge={edge} title="MONOPOLY" caption="ONE TURN AT A TIME" label="The thimble continues from where its last turn ended." /></div>
    <aside className="explorer-controls">
      <h3>Monopoly movement is a Markov chain.</h3>
      <p>In a <strong>Markov chain</strong>, only the current state determines the odds of the next state. You don’t need to know the history.</p>
      <p>With fresh dice rolls and independent card draws, two players in the same state have the same movement odds, no matter how they got there.</p>
      <RollControls demo={demo} />
    </aside>
  </div>
}

export function MatrixExplorer({ baseline = false }: { baseline?: boolean }) {
  const matrix = baseline ? diceOnly : T
  const readoutId = useId()
  const demo = useTurnDemo(baseline)
  const [locked, setLocked] = useState<Edge>()
  const [hover, setHover] = useState<Edge>()
  const pinned = demo.busy ? demo.result : locked ?? demo.result
  const edge = hover ?? pinned
  const p = edge && matrix[edge.to][edge.from]
  const inspectedEdge = hover ?? (demo.busy ? undefined : locked)
  const boardEdge = inspectedEdge ?? demo.edge
  function lock(edge: Edge) {
    demo.startAt(edge.from); setHover(undefined); setLocked(edge)
  }
  function select(i: number) {
    demo.startAt(i); setHover(undefined); setLocked(undefined)
  }
  return <div className="card matrix-explorer" data-matrix={baseline ? 'baseline' : 'full'}>
    <div className="matrix-body"><div className="chart-top"><div><span className="eyebrow">{matrix.length} × {matrix.length} · one turn</span><h3>{baseline ? 'Dice only' : 'Every possible transition'}</h3></div></div>
      <MatrixChart baseline={baseline} readoutId={readoutId} origin={demo.origin} pinned={pinned} preview={hover} onPreview={setHover} onLock={lock} />
      <div className="matrix-key" aria-label="Transition probability color scale">{[0, .01, .05, .1, .25].map(p => <div key={p}><i style={{ background: matrixColor(p) }} />{p === .25 ? '25%+' : `${Math.round(p * 100)}%`}</div>)}</div>
      <p className="hint">Hover or use the arrow keys to inspect a cell. Click or press Enter to pin it.</p>
    </div>
    <div className="matrix-side" ref={demo.demo}>
      <div className="matrix-readout" id={readoutId} aria-live={demo.paused ? 'polite' : 'off'}>
        <p className="eyebrow">{hover ? 'Previewing transition' : pinned ? 'Pinned transition' : 'Starting column'}</p>
        {edge ? <>
          <div className="edge-names"><span>{names(edge.from)}</span><Icon type="arrow" size={16} /><span>{names(edge.to)}</span></div>
          <strong>{percent(p!)}</strong> <span className="hint">{p === 0 ? 'Not possible in one turn' : 'probability in one turn'}</span>
        </> : <div className="edge-names">{names(demo.origin)}</div>}
      </div>
      <div className="board-frame"><Board selected={demo.position} token={demo.moving ? demo.edge!.to : demo.position}
        moveToken={demo.moving} edge={boardEdge} motionEdge={demo.edge} zero={Boolean(inspectedEdge && p === 0)} onTile={select} tileLimit={matrix.length}
        title="THE BOARD" caption="FROM → TO" label="Roll to see the thimble’s transition. Choose a tile to set its starting position." /></div>
      <RollControls demo={demo} onStart={() => { setLocked(undefined); setHover(undefined) }} />
      <p className="hint">Click a tile to choose where to roll from. The starting column is highlighted first; the turn pins its destination cell.</p>
    </div>
  </div>
}

const hottest = stationary.map((p, i) => ({ p, i })).filter(({ i }) => i < 40).sort((a, b) => b.p - a.p).slice(0, 4)
export function HeatExplorer() {
  const [mode, setMode] = useState<'long' | 'turns'>('long')
  const [from, setFrom] = useState(0)
  const [inspected, setInspected] = useState(hottest[0].i)
  const [preview, setPreview] = useState<number>()
  const [turns, setTurns] = useState(4)
  const bars = useRef<HTMLDivElement>(null)
  const values = mode === 'long' ? stationary : distribution(from, turns)
  const cap = Math.ceil(Math.max(...values) * 100) / 100
  const active = preview ?? inspected
  function pick(i: number) { setInspected(i); revealState(bars.current, i) }
  function start(i: number) { setFrom(i); pick(i) }
  function select(i: number) { if (mode === 'turns') start(i); else pick(i) }
  function previewBoard(i?: number) { setPreview(i); revealState(bars.current, i) }
  return <div className="card heat-card"><div className="explorer heat-explorer">
    <div className="board-frame"><Board selected={mode === 'turns' ? from : undefined} highlighted={active} values={values} showValues color={p => heatColor(p / cap)} onTile={select} onHover={previewBoard}
      title="THE HOT SPOTS" caption={mode === 'long' ? 'LONG-RUN LANDING ODDS' : `AFTER ${turns} ${turns === 1 ? 'TURN' : 'TURNS'}`} label={mode === 'long' ? 'Long-run landing probability heatmap. Select a tile to inspect it.' : 'After-turn probability heatmap. Select a tile to change the start.'} /></div>
    <aside className="explorer-controls"><span className="eyebrow">Landing probability</span><h3>Read the board.</h3>
      <div className="segmented" role="group" aria-label="Heatmap mode">
        <button type="button" aria-pressed={mode === 'long'} onClick={() => setMode('long')}>Long run</button>
        <button type="button" aria-pressed={mode === 'turns'} onClick={() => setMode('turns')}>After n turns</button>
      </div>
      {mode === 'long' ? <>
        <p>Click a tile to see how often you finish a turn there in the long run.</p>
        <div className="hot-list"><span className="eyebrow">Top tiles (excluding Jail stays)</span>{hottest.map(({ i, p }) => <button key={i} type="button" aria-pressed={active === i} onClick={() => pick(i)}><span>{tiles[i].name}</span><strong>{percent(p)}</strong></button>)}</div>
      </> : <>
        <p>Click a tile to set your start. The board shows where you might be after the chosen number of turns.</p>
        <ChosenTile label="Starting space" value={from} />
        <label className="turn-range"><span><span className="eyebrow">Number of turns</span><strong>{turns}</strong></span><input type="range" min="0" max="20" value={turns} onChange={event => setTurns(Number(event.target.value))} /></label>
      </>}
      <div className="heat-key"><div style={{ background: `linear-gradient(90deg, ${[0, .16, .45, .73, 1].map(x => heatColor(x)).join(',')})` }} /><span>0%</span><span>{percent(cap)}</span></div>
    </aside>
    </div><div className="flatten-vector">
      <div className="vector-heading"><span className="eyebrow">The same probabilities, unwrapped</span><strong>{names(active)} · {percent(values[active])}</strong></div>
      <div className="vector-scroll" ref={bars}><HeatBars values={values} cap={cap} active={active} onHover={setPreview} onPick={pick} /></div>
      <p className="hint">Hover over the board or a bar to compare the same tile. <span className="vector-mobile-hint inline">Swipe to see all states.</span></p>
    </div>
  </div>
}

export function TravelExplorer() {
  const [from, setFrom] = useState(0)
  const [to, setTo] = useState(39)
  const [pick, setPick] = useState<'from' | 'to'>('to')
  const time = travelTo(to)[from]
  return <div className="card explorer travel-explorer">
    <div className="board-frame"><Board selected={from} target={to} onTile={pick === 'from' ? setFrom : setTo} title="TRAVEL TIME" caption="FIRST ARRIVAL" label={`Travel time board. Select a tile to set the ${pick === 'from' ? 'start' : 'destination'}.`} /></div>
    <aside className="explorer-controls"><span className="eyebrow">First-passage time</span><h3>Pick two spaces.</h3>
      <div className="segmented" role="group" aria-label="Board click sets"><button type="button" onClick={() => setPick('from')} aria-pressed={pick === 'from'}>Pick start</button><button type="button" onClick={() => setPick('to')} aria-pressed={pick === 'to'}>Pick destination</button></div>
      <p>Choose what to set, then click a tile on the board.</p>
      <div className="travel-picks"><ChosenTile label="Starting space" value={from} /><ChosenTile label="Destination" value={to} /></div>
      <div className="travel-reading" aria-live="polite"><strong>{Number.isFinite(time) ? time.toFixed(1) : '∞'}</strong><span>turns on average</span><p>{!Number.isFinite(time) ? 'You can land on Go to Jail, but your turn ends in Jail instead.' : from === to ? 'You’re already at the destination.' : `From ${tiles[from].name} to ${tiles[to].name}, counting until you first end a turn there.`}</p></div>
    </aside>
  </div>
}
