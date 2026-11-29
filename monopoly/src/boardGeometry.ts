export const S = 600, C = 84, W = 48
export type Edge = { from: number; to: number; direct?: boolean }
type Point = [number, number]
export function box(i: number): [number, number, number, number, number] {
  if (i === 0) return [S - C, S - C, C, C, 0]
  if (i === 10) return [0, S - C, C, C, 0]
  if (i === 20) return [0, 0, C, C, 0]
  if (i === 30) return [S - C, 0, C, C, 0]
  if (i >= 40) return [8 + (i - 40) * 35, S - 33, 33, 24, 0]
  if (i < 10) return [S - C - i * W, S - C, W, C, 0]
  if (i < 20) return [0, S - C - (i - 10) * W, C, W, 90]
  if (i < 30) return [C + (i - 21) * W, 0, W, C, 180]
  return [S - C, C + (i - 31) * W, C, W, -90]
}
export function center(i: number): Point {
  if (i === 10) return [42, 544]
  const [x, y, w, h] = box(i)
  return [x + w / 2, y + h / 2]
}
const physical = (i: number) => i >= 40 ? 10 : i
const near = 100, far = S - near
const corners: Point[] = [[far, far], [near, far], [near, near], [far, near]]
function onTrack(i: number): Point {
  if (i % 10 === 0) return corners[i / 10]
  const [x, y] = center(i)
  if (i < 10) return [x, far]
  if (i < 20) return [near, y]
  if (i < 30) return [x, near]
  return [far, y]
}
export function pathPoints({ from, to }: Edge): Point[] {
  const start = physical(from), end = physical(to)
  if (start === end) return [center(from), center(to)]
  const wrapEnd = start > end ? end + 40 : end
  const points = [center(from), onTrack(start)]
  for (let i = (Math.floor(start / 10) + 1) * 10; i < wrapEnd; i += 10) points.push(onTrack(i % 40))
  return [...points, onTrack(end), center(to)]
}
function shorten([x, y]: Point, [u, v]: Point, length: number): Point {
  const t = Math.min(.33, length / (Math.hypot(u - x, v - y) || 1))
  return [x + t * (u - x), y + t * (v - y)]
}
export function edgePath(edge: Edge, full = false) {
  if (edge.from === edge.to) {
    const [x, y] = center(edge.from)
    const dx = S / 2 - x, dy = S / 2 - y, d = Math.hypot(dx, dy)
    const a = dx / d, b = dy / d
    return `M${x},${y} C${x + a * 64 - b * 37},${y + b * 64 + a * 37} ${x + a * 64 + b * 37},${y + b * 64 - a * 37} ${x + (full ? 0 : a * 12)},${y + (full ? 0 : b * 12)}`
  }
  const points = edge.direct ? [center(edge.from), center(edge.to)] : pathPoints(edge)
  const last = points.length - 1
  if (!full) {
    points[0] = shorten(points[0], points[1], 7)
    points[last] = shorten(points[last], points[last - 1], 10)
  }
  // Leave the long segments straight and round the turns without cutting across the board.
  return `M${points[0]}` + points.slice(1, -1).map(([x, y], i) => {
    const at: Point = [x, y]
    return `L${shorten(at, points[i], 11)} Q${at} ${shorten(at, points[i + 2], 11)}`
  }).join(' ') + ` L${points[last]}`
}
