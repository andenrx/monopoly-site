import { useCallback, useId } from 'react'
import { names, percent, tiles } from './model'

import { box, C, center, edgePath, W } from './boardGeometry'
import type { Edge } from './boardGeometry'
export type { Edge } from './boardGeometry'

function ValueBadge({ x, y, width, label }: { x: number; y: number; width: number; label: string }) {
  const height = width === 31 ? 11 : 15
  return <g className="tile-probability" transform={`translate(${x} ${y})`} aria-hidden="true">
    <rect x={-width / 2} y={-height / 2} width={width} height={height} rx="3" />
    <text y=".2" dominantBaseline="central" textAnchor="middle" fontSize={width === 31 ? 7.2 : 9.5}>{label}</text>
  </g>
}

type Props = {
  selected?: number; target?: number; highlighted?: number; token?: number; moveToken?: boolean; edge?: Edge; motionEdge?: Edge; zero?: boolean;
  values?: number[]; showValues?: boolean; color?: (p: number) => string; onTile?: (i: number) => void; onHover?: (i?: number) => void;
  title: string; caption: string; label: string; tileLimit?: number;
}
export function Board({ selected, target, highlighted, token, moveToken, edge, motionEdge = edge, zero, values, showValues, color, onTile, onHover, title, caption, label, tileLimit = tiles.length }: Props) {
  const marker = useId()
  const trace = edge && edgePath(edge)
  const beginMotion = useCallback((node: SVGElement | null) => { (node as SVGAnimationElement | null)?.beginElement() }, [])
  const motion = moveToken && motionEdge && !matchMedia('(prefers-reduced-motion: reduce)').matches ? edgePath(motionEdge, true) : undefined
  return <svg className="board" viewBox="-1 -1 602 602" role="group" aria-label={label}>
    <defs>
      <pattern id={`${marker}-dots`} width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".9" fill="#4f6456" opacity=".19" /></pattern>
      <marker id={`${marker}-tip`} markerWidth="7" markerHeight="7" refX="5.8" refY="3.5" orient="auto"><path d="M0 0L7 3.5L0 7Z" fill="var(--accent)" /></marker>
    </defs>
    <rect width="600" height="600" fill="#dbe5d0" />
    <rect x="84" y="84" width="432" height="432" fill={`url(#${marker}-dots)`} />
    <rect x="103" y="103" width="394" height="394" rx="3" fill="none" stroke="#869786" strokeWidth="1" />
    <g className="board-brand" aria-hidden="true">
      <path d="M277 218h46M277 376h46" stroke="#82927c" />
      <g transform="translate(300 262) rotate(-13)" stroke="#374d40" strokeWidth="1.5" fill="#dbe5d0">
        <rect x="-34" y="-21" width="36" height="36" rx="6" /><rect x="3" y="-15" width="36" height="36" rx="6" />
        <g fill="#374d40" stroke="none"><circle cx="-25" cy="-12" r="2.3" /><circle cx="-16" cy="-3" r="2.3" /><circle cx="-7" cy="6" r="2.3" /><circle cx="12" cy="-6" r="2.3" /><circle cx="30" cy="-6" r="2.3" /><circle cx="12" cy="12" r="2.3" /><circle cx="30" cy="12" r="2.3" /></g>
      </g>
      <text x="300" y="327" className="board-title">{title}</text>
      <text x="300" y="351" className="board-caption">{caption}</text>
    </g>
    {tiles.slice(0, tileLimit).map((tile, i) => {
      const [x, y, w, h, angle] = box(i)
      const corner = i < 40 && i % 10 === 0
      const value = values && showValues ? percent(values[i]) : undefined
      const isSelected = selected === i || edge?.from === i
      const isTarget = target === i || edge?.to === i
      return <g key={i} data-state={i} className={`tile${isSelected ? ' selected' : ''}${isTarget ? ' target' : ''}${highlighted === i ? ' highlighted' : ''}`} tabIndex={onTile ? 0 : undefined} role={onTile ? 'button' : undefined}
        onMouseEnter={onHover ? () => onHover(i) : undefined} onMouseLeave={onHover ? () => onHover() : undefined}
        onFocus={onHover ? () => onHover(i) : undefined} onBlur={onHover ? () => onHover() : undefined}
        aria-label={onTile ? `${names(i)}${values ? `: ${percent(values[i])}` : ''}` : undefined} aria-pressed={onTile ? isSelected || isTarget : undefined}
        onClick={onTile ? () => onTile(i) : undefined} onKeyDown={onTile ? event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onTile(i) } } : undefined}>
        <rect className="tile-base" x={x} y={y} width={w} height={h} fill={values && color ? color(values[i]) : i >= 40 ? '#e9c6a3' : '#faf5e7'} />
        {i >= 40 ? <>
          <text className="tile-jail" x={x + w / 2} y={y + (value ? 9 : 15.5)}>{tile.lines[0]}</text>
          {value && <ValueBadge x={x + w / 2} y={y + 17} width={31} label={value} />}
        </> :
          <g transform={`translate(${x + w / 2},${y + h / 2}) rotate(${angle})`}>
            {tile.color && <rect x={-W / 2 + .45} y={-C / 2 + .45} width={W - .9} height="13" fill={tile.color} stroke="#273d32" strokeWidth=".6" />}
            <text x={corner ? -34 : -18} y={corner ? -30 : value ? (tile.color ? -20 : -29) : 35} className="tile-number">{String(i).padStart(2, '0')}</text>
            {tile.symbol && <text className={`tile-icon${corner ? ' corner-icon' : ''}`} y={corner ? 25 : -7}>{tile.symbol}</text>}
            <text className={corner ? 'tile-corner' : 'tile-name'}>
              {tile.lines.map((line, j) => <tspan key={line} x="0" y={(i === 10 ? -15 : corner ? -12 : tile.symbol ? 9 : -8) + j * (corner ? 12 : 9)}>{line}</tspan>)}
            </text>
            {value && <ValueBadge x={0} y={corner ? -31 : 31} width={41} label={value} />}
          </g>}
        {i === 10 && tileLimit > 40 && <text className="tile-jail" x="42" y="561">JAIL STATES</text>}
        <rect className="tile-highlight" x={x + 1.7} y={y + 1.7} width={w - 3.4} height={h - 3.4} />
      </g>
    })}
    {edge && <g aria-hidden="true" pointerEvents="none">
      <path className="board-arrow-halo" d={trace} />
      <path className="board-arrow" d={trace} strokeDasharray={zero ? '5 6' : undefined} markerEnd={`url(#${marker}-tip)`} />
    </g>}
    {token !== undefined && <g key={motion ? 'thimble-in-motion' : 'thimble-at-rest'} aria-hidden="true" className="board-token" transform={motion ? undefined : `translate(${center(token).join(' ')})`}>
      {motion && <animateMotion key={motion} path={motion} begin="indefinite" dur=".5s" fill="freeze" ref={beginMotion} />}
      <ellipse cx="1" cy="11" rx="14" ry="4.5" fill="#26372e55" />
      <path d="M-13 8L-9-9Q-8-15 0-15T9-9L13 8Q13 13 0 13T-13 8Z" fill="#fff9ed" stroke="#fff9ed" strokeWidth="4" strokeLinejoin="round" />
      <path d="M-13 8L-9-9Q-8-15 0-15T9-9L13 8Q13 13 0 13T-13 8Z" fill="#aab9bc" stroke="#26372e" strokeWidth="1.6" />
      <path d="M-8 1L-6-8Q-5-11 0-11" fill="none" stroke="#edf3ed" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M-12 5Q0 10 12 5L13 8Q13 13 0 13T-13 8Z" fill="#6c8686" stroke="#26372e" strokeWidth="1.2" />
      <g fill="#435a59">{[[-3,-7],[2,-7],[6,-6],[-5,-2],[0,-2],[5,-1],[-7,2],[-2,3],[3,3],[8,2]].map(([x,y]) => <circle key={`${x},${y}`} cx={x} cy={y} r="1.1" />)}</g>
    </g>}
  </svg>
}
