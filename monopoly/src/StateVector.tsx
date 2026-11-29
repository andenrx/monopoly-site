import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Board } from './Board'
import { names, percent, tiles } from './model'

export const VECTOR_WIDTH = 1030, VECTOR_LEFT = 45, VECTOR_STEP = 23
export const stateX = (i: number) => VECTOR_LEFT + i * VECTOR_STEP
export const stateLabel = (i: number) => String(i).padStart(2, '0')

type AxisProps = { y?: number; active: number; onHover?: (i?: number) => void; onPick?: (i: number) => void; values?: number[] }
export function StateAxis({ y = 3, active, onHover, onPick, values }: AxisProps) {
  return <g className="state-axis" role="group" aria-label="Board state numbers">
    {tiles.map((tile, i) => <g key={i} data-vector-state={i} className={`state-axis-cell${active === i ? ' active' : ''}`} transform={`translate(${stateX(i)} ${y})`}
      tabIndex={onPick ? 0 : undefined} role={onPick ? 'button' : undefined} aria-pressed={onPick ? active === i : undefined}
      aria-label={`${names(i)}${values ? `: ${percent(values[i])}` : ''}`}
      onMouseEnter={() => onHover?.(i)} onMouseLeave={() => onHover?.()} onFocus={() => onHover?.(i)} onBlur={() => onHover?.()}
      onClick={() => onPick?.(i)} onKeyDown={event => { if (onPick && (event.key === ' ' || event.key === 'Enter')) { event.preventDefault(); onPick(i) } }}>
      <rect className="state-cell" width={VECTOR_STEP - 2} height="24" rx="2" />
      <rect x="2" y="2" width={VECTOR_STEP - 6} height="4" rx="1" fill={tile.color ?? (i >= 40 ? '#ca9163' : '#a5ac92')} />
      <text x={(VECTOR_STEP - 2) / 2} y="17" textAnchor="middle">{stateLabel(i)}</text>
    </g>)}
  </g>
}

export function revealState(scroller: HTMLDivElement | null, i?: number) {
  if (!scroller || i === undefined) return
  const element = scroller.querySelector(`[data-vector-state="${i}"]`)
  if (!element) return
  const { left, right } = element.getBoundingClientRect()
  const bounds = scroller.getBoundingClientRect()
  if (left < bounds.left + 6) scroller.scrollLeft += left - bounds.left - 10
  else if (right > bounds.right - 6) scroller.scrollLeft += right - bounds.right + 10
}

export function FlattenExplorer({ heading }: { heading: ReactNode }) {
  const [pinned, setPinned] = useState(0)
  const [preview, setPreview] = useState<number>()
  const track = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null)
  const square = useRef<HTMLDivElement>(null), strip = useRef<HTMLDivElement>(null), flights = useRef<HTMLDivElement>(null)
  const active = preview ?? pinned
  function previewBoard(i?: number) { setPreview(i); revealState(strip.current, i) }
  function pinBoard(i: number) { setPinned(i); revealState(strip.current, i) }
  useEffect(() => {
    const frame = track.current!, stage = panel.current!, vector = strip.current!, layer = flights.current!
    const starts = Array.from(square.current!.querySelectorAll('.tile-base'))
    const ends = Array.from(vector.querySelectorAll('[data-vector-state]'))
    const ghosts = Array.from(layer.children) as HTMLElement[]
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const clamp = (p: number) => Math.min(1, Math.max(p, 0))
    const lerp = (a: number, b: number, p: number) => a + (b - a) * p
    let raf = 0
    function update() {
      raf = 0
      const height = stage.getBoundingClientRect().height
      const staticView = motion.matches || height + 24 > document.documentElement.clientHeight
      frame.classList.toggle('flatten-static', staticView)
      const origin = frame.getBoundingClientRect()
      const span = origin.height - height
      const p = staticView || span <= 0 ? 1 : clamp((16 - origin.top) / span)
      const moving = p > 0 && p < 1
      const bounds = moving ? layer.getBoundingClientRect() : null
      const locations = moving ? starts.map((start, i) => [start.getBoundingClientRect(), ends[i].getBoundingClientRect()]) : []
      stage.style.setProperty('--unfold-progress', String(p))
      layer.style.visibility = moving ? 'visible' : 'hidden'
      locations.forEach(([start, end], i) => {
        const offset = i / (ghosts.length - 1) * .34
        const raw = clamp((p - offset) / .66)
        const t = raw * raw * (3 - 2 * raw)
        const x = lerp(start.left, end.left, t) - bounds!.left
        const y = lerp(start.top, end.top, t) - bounds!.top - Math.sin(t * Math.PI) * (i % 4) * 14
        const ghost = ghosts[i]
        ghost.style.width = `${end.width}px`
        ghost.style.height = `${end.height}px`
        ghost.style.transform = `translate(${x}px, ${y}px) scale(${lerp(start.width / end.width, 1, t)}, ${lerp(start.height / end.height, 1, t)})`
        ghost.style.opacity = String(clamp(raw * 8))
      })
    }
    function schedule() { if (!raf) raf = requestAnimationFrame(update) }
    const resize = new ResizeObserver(schedule)
    resize.observe(frame); resize.observe(stage)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    vector.addEventListener('scroll', schedule, { passive: true })
    motion.addEventListener('change', schedule)
    schedule()
    return () => {
      cancelAnimationFrame(raf); resize.disconnect()
      window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule)
      vector.removeEventListener('scroll', schedule); motion.removeEventListener('change', schedule)
    }
  }, [])
  return <div className="flatten-track" ref={track}><div className="flatten-panel" ref={panel}>
    {heading}
    <div className="card flatten-card">
    <div className="flatten-top"><div className="board-frame" ref={square}><Board highlighted={active} onTile={pinBoard} onHover={previewBoard}
      title="THE BOARD" caption="PHYSICAL LAYOUT" label="Square board linked to the flattened vector below." /></div>
      <div className="explorer-controls"><span className="eyebrow">Square board → state vector</span><h3>Unwrap the board.</h3>
        <p>Each number identifies one state. Start at Go (00) and put the two Jail states last.</p>
        <p className="unwrap-instructions">Scroll down to unfold, or back up to fold.</p>
        <div className="unwrap-progress" aria-hidden="true"><span /></div>
        <p className="hint">Hover or focus a tile to find it in both views.</p>
      </div></div>
    <div className="flatten-vector"><div className="vector-heading"><span className="eyebrow">State order</span><strong>{names(active)}</strong></div>
      <div className="vector-scroll" ref={strip}>
        <svg className="vector-svg" viewBox={`0 0 ${VECTOR_WIDTH} 32`} role="group" aria-label="All board states in vector order">
          <StateAxis active={active} onHover={setPreview} onPick={setPinned} />
        </svg>
      </div><p className="hint vector-mobile-hint">Swipe the vector to see all 42 states.</p>
    </div>
    <div className="flight-layer" ref={flights} aria-hidden="true">{tiles.map((tile, i) =>
      <span className="state-flight" key={i} style={{ borderTopColor: tile.color ?? (i >= 40 ? '#ca9163' : '#a5ac92') }}>{stateLabel(i)}</span>,
    )}</div>
    </div>
  </div></div>
}
