import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { matrixColor } from './Charts'
import { BOARD_SIZE, dicePdf, percent } from './model'

const stages = [
  { name: 'Dice totals', note: 'Start with the probabilities from “Reroll on doubles.” Set the three-doubles Jail outcome aside for now.' },
  { name: 'Heatmap vector', note: 'Replace each bar with one colored cell. Darker cells mean more likely roll totals.' },
  { name: 'Copy down and right', note: 'Copy the vector down and to the right. Each new column starts one row lower: a roll of r from tile i reaches row i + r before wrapping.' },
  { name: 'Wrap at Go', note: 'Move every entry below row 39 up by 40 rows. This is the exact dice-only matrix. Jail is added in the next step.' },
]
const board = Array.from({ length: BOARD_SIZE }, (_, i) => i)
const probs = board.map(r => dicePdf.sums[r] ?? 0)
const colors = probs.map(matrixColor)
const clamp = (p: number) => Math.min(1, Math.max(p, 0))
const blend = (a: number, b: number, p: number) => a + (b - a) * p
const smooth = (p: number) => p * p * (3 - 2 * p)
const gridX = 155, gridY = 36, cell = 5.35, baseline = 225

export function DiceMatrixBuilder({ heading }: { heading: ReactNode }) {
  const [progress, setProgress] = useState(0)
  const track = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null)
  const id = useId()
  const last = stages.length - 1
  const current = Math.round(progress)
  useEffect(() => {
    const frame = track.current!, stage = panel.current!
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let request = 0
    function update() {
      request = 0
      const height = stage.getBoundingClientRect().height
      const staticView = motion.matches || height > document.documentElement.clientHeight
      frame.classList.toggle('builder-static', staticView)
      if (staticView) return
      const bounds = frame.getBoundingClientRect()
      const span = bounds.height - height
      if (span > 0) setProgress(clamp(-bounds.top / span) * last)
    }
    function schedule() { if (!request) request = requestAnimationFrame(update) }
    const observer = new ResizeObserver(schedule)
    observer.observe(frame); observer.observe(stage)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    motion.addEventListener('change', schedule)
    schedule()
    return () => {
      cancelAnimationFrame(request); observer.disconnect()
      window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule)
      motion.removeEventListener('change', schedule)
    }
  }, [last])
  const phase = (i: number) => smooth(clamp((progress - i - .06) / .88))
  const fold = phase(0), copy = phase(1), wrap = phase(2)
  const row = cell, height = cell - .37
  const colX = (i: number) => gridX + i * cell
  const barX = (i: number) => 39 + i * 11.55
  const column = (from: number, overflow: boolean) => <use href={`#${id}-vector`} clipPath={`url(#${id}-${from}-${overflow ? 'overflow' : 'ordinary'})`} />
  return <div className="builder-track" ref={track}><div className="builder-panel" ref={panel}>
    {heading}
    <div className="card dice-builder">
    <div className="builder-static-controls" aria-label="Matrix construction">
      <button type="button" className="button" disabled={current === 0} onClick={() => setProgress(current - 1)}>Back</button>
      <button type="button" className="button" disabled={current === last} onClick={() => setProgress(current + 1)}>Next</button>
    </div>
    <p className="hint builder-scroll-hint">Scroll down to build the matrix. Scroll back up to reverse the steps.</p>
    <svg className="builder-chart" viewBox="0 0 525 478" role="img" data-step={current} data-progress={progress} aria-label={`${stages[current].name}. ${stages[current].note}`}>
      <defs>
        <g id={`${id}-vector`}>{colors.map((fill, r) => <rect key={r} y={r * row} width={cell - .37} height={height} fill={fill} />)}</g>
        {board.slice(1).map(i => <g key={i}>
          <clipPath id={`${id}-${i}-ordinary`}><rect width={cell} height={(BOARD_SIZE - i) * row} /></clipPath>
          <clipPath id={`${id}-${i}-overflow`}><rect y={(BOARD_SIZE - i) * row} width={cell} height={i * row} /></clipPath>
        </g>)}
      </defs>
      <g opacity={1 - fold} aria-hidden="true">
        <text className="axis-title" x="38" y="22">REROLL ON DOUBLES</text>
        {[0, .05, .1, .15, .2].map(p => <g className="axis-text" key={p}>
          <line className="chart-gridline" x1="34" x2="505" y1={baseline - p * 885} y2={baseline - p * 885} />
          <text x="30" y={baseline - p * 885 + 3} textAnchor="end">{Math.round(p * 100)}%</text>
        </g>)}
        {board.filter(r => r % 5 === 0).map(r => <text className="axis-text" key={r} x={barX(r)} y="243">{r}</text>)}
        <text className="axis-title" x="260" y="266" textAnchor="middle">TOTAL SPACES</text>
      </g>
      <g opacity={fold * (1 - copy)} aria-hidden="true">
        <text className="axis-title" x={gridX - 12} y="22">ROLL TOTAL</text>
        {[0, 10, 20, 30, 39].map(r => <text className="axis-text" key={r} x={gridX - 7} y={gridY + row * r + 6} textAnchor="end">{r}</text>)}
      </g>
      <g opacity={copy} aria-hidden="true">
        <text className="axis-title" x="268" y="13" textAnchor="middle">FROM STATE</text>
        {[0, 10, 20, 30, 39].map(i => <text className="axis-text" key={i} x={colX(i) + 3} y="29" textAnchor="middle">{i}</text>)}
        {[0, 10, 20, 30, 39].map(r => <text className="axis-text" key={r} x={gridX - 7} y={gridY + row * r + 5} textAnchor="end">{r}</text>)}
        <text className="axis-title" transform="translate(104 148) rotate(-90)" textAnchor="middle">DESTINATION ROW</text>
        <rect x={gridX - .5} y={gridY - .5} width={cell * BOARD_SIZE + .5} height={row * BOARD_SIZE + .5} rx="1" fill="#f4efe2" stroke="#a39e91" />
        <line x1={gridX - 4} x2={colX(40) + 4} y1={gridY + row * BOARD_SIZE} y2={gridY + row * BOARD_SIZE} stroke="var(--accent)" strokeDasharray="4 3" opacity={copy * (1 - wrap)} />
      </g>
      {copy > 0 && board.slice(1).map(i => {
        const offset = i * copy * row
        return <g key={i} transform={`translate(${blend(gridX, colX(i), copy)} ${gridY})`} opacity={Math.min(1, copy * 3)}>
          <g transform={`translate(0 ${offset})`}>{column(i, false)}</g>
          <g transform={`translate(0 ${offset - BOARD_SIZE * row * wrap})`}>{column(i, true)}</g>
        </g>
      })}
      {probs.map((p, r) => <rect key={r} x={blend(barX(r), gridX, fold)} y={blend(baseline - p * 885, gridY + r * row, fold)}
        width={blend(9, cell - .37, fold)} height={blend(p * 885, height, fold)} fill={fold > .45 ? colors[r] : '#658268'} />)}
      <g aria-hidden="true">
        <rect x="36" y="461" width="9" height="9" rx="2" fill="var(--accent)" />
        <text className="axis-text" x="51" y="469">SEPARATE: THREE DOUBLES → JAIL ({percent(dicePdf.jail)})</text>
      </g>
    </svg>
    <p className="builder-note">{stages[current].note}</p>
    </div>
  </div></div>
}
