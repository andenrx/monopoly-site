import katex from 'katex'
import 'katex/dist/katex.min.css'
import { spectrum } from './model'

export function MathText({ tex, display = false }: { tex: string; display?: boolean }) {
  const html = katex.renderToString(tex, { displayMode: display, throwOnError: true })
  return display ? <div className="formula" dangerouslySetInnerHTML={{ __html: html }} /> : <span dangerouslySetInnerHTML={{ __html: html }} />
}

export function EigenNotes() {
  return <article className="card inline-notes" aria-labelledby="eigen-title">
    <h3 id="eigen-title">The steady state is an eigenvector</h3>
    <p>An <strong>eigenvector</strong> stays on the same line when multiplied by a matrix: the matrix scales it by a number called its <strong>eigenvalue</strong>. An eigenvalue of 1 means there’s no change at all, not even in length.</p>
    <MathText tex="T\mathbf{w}=\lambda\mathbf{w},\qquad T^n\mathbf{w}=\lambda^n\mathbf{w}" display />
    <p>Here a probability vector tells us how likely each board state is. We find the eigenvector for <MathText tex="\lambda=1" /> and scale its entries so they add to 1. The result is a <strong>steady-state distribution</strong>: applying <MathText tex="T" /> leaves every probability unchanged, turn after turn. That doesn’t mean the thimble stops moving; the odds stay the same.</p>
    <MathText tex="T\boldsymbol{\pi}=\boldsymbol{\pi},\qquad \sum_{i=0}^{41}\pi_i=1" display />
    <p>For this matrix, all other eigenvalues have magnitude less than 1 (the largest is about <strong>{spectrum.nextLargest.toFixed(3)}</strong>). Their effects fade with repeated turns, so the starting distribution approaches the same steady state shown in Long run mode.</p>
    <MathText tex="T^n\mathbf{v}_0\longrightarrow\boldsymbol{\pi}" display />
  </article>
}
