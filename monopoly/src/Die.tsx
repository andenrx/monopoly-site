const faces = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]]

export const randomDie = () => 1 + Math.floor(Math.random() * 6)

export function Die({ value }: { value: number }) {
  return <div className="die" role="img" aria-label={String(value)}>{Array.from({ length: 9 }, (_, i) => <span key={i} className={faces[value - 1].includes(i) ? 'pip filled' : 'pip'} />)}</div>
}
