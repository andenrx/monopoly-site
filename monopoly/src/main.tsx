import { createRoot } from 'react-dom/client'
import '@fontsource-variable/fraunces'
import '@fontsource-variable/fraunces/wght-italic.css'
import '@fontsource-variable/dm-sans'
import './style.css'
import { DiceChart } from './Charts'
import { HeatExplorer, Icon, MatrixExplorer, Section, SectionHeading, TravelExplorer, TurnExplorer } from './Explorers'
import { percent, stationary } from './model'
import { DiceMatrixBuilder } from './DiceMatrixBuilder'
import { FlattenExplorer } from './StateVector'
import { EigenNotes, MathText } from './Math'

function RentNote() {
  const properties = [
    { name: 'Illinois Avenue', index: 24, costs: [200, 350, 500, 650, 800], rents: [20, 100, 300, 750, 925] },
    { name: 'Boardwalk', index: 39, costs: [400, 600, 800, 1000, 1200], rents: [35, 175, 500, 1100, 1300] },
  ]
  return <article className="card inline-notes" aria-labelledby="rent-title">
    <p className="eyebrow">Applying the long-run odds</p><h3 id="rent-title">What does that mean for rent?</h3>
    <p>The notebook compares Illinois Avenue and Boardwalk using landing probability × rent as an estimate of income per opponent per turn. This comparison uses updated probabilities and the notebook’s illustrative rent and cost figures. It leaves out intermediate landings, color-set bonuses, and game strategy.</p>
      {properties.map(({ name, index, costs, rents }) => {
        const incomes = rents.map(rent => stationary[index] * rent)
        const rows = [
          ['Cost', costs.map(x => `$${x}`)], ['Rent', rents.map(x => `$${x}`)], ['Income', incomes.map(x => `$${x.toFixed(2)}`)],
          ['Return / turn', incomes.map((x, i) => percent(x / costs[i]))], ['Break-even turns', incomes.map((x, i) => (costs[i] / x).toFixed(1))],
        ] as const
        return <div className="rent-table" key={index}><table><caption>{name} · {percent(stationary[index])}</caption><thead><tr><th scope="col">Houses</th>{costs.map((_, i) => <th key={i} scope="col">{i}</th>)}</tr></thead><tbody>{rows.map(([label, values]) => <tr key={label}><th scope="row">{label}</th>{values.map((v, i) => <td key={i}>{v}</td>)}</tr>)}</tbody></table></div>
      })}<p>In this comparison, Boardwalk brings in more rent at each house count, but Illinois Avenue gives a better return relative to its cost.</p>
  </article>
}

function App() {
  return <><main id="top" className="wrap">
      <div className="hero">
        <div className="hero-content"><p className="eyebrow hero-kicker"><span /> An interactive probability notebook</p><h1>Monopoly<br /><em>by the numbers.</em></h1>
          <p>Where do you land when you play Monopoly? Watch one turn, then see what happens when you let the game run for thousands of turns.</p>
          <div className="hero-actions"><a className="button primary" href="#play">Watch a turn <Icon type="down" size={17} /></a></div>
        </div>
        <div className="hero-art" aria-hidden="true"><svg viewBox="0 0 410 285" fill="none">
          <defs><pattern id="hero-dots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="#859781" /></pattern></defs>
          <rect x="14" y="12" width="382" height="260" rx="2" fill="#e6ead8" />
          <rect x="14" y="12" width="382" height="260" rx="2" fill="url(#hero-dots)" opacity=".34" />
          <rect x="25" y="23" width="360" height="238" rx="2" stroke="#a1ad95" />
          <path d="M44 215C73 146 128 148 183 175S307 222 344 91m-16 10 17-15 6 22" stroke="#b94b33" strokeWidth="2" strokeDasharray="5 6" strokeLinecap="round" strokeLinejoin="round" />
          <g transform="translate(139 127) rotate(-19)"><rect x="-49" y="-42" width="100" height="100" rx="17" fill="#a9b69f" /><rect x="-54" y="-54" width="100" height="100" rx="17" fill="#f9f2e1" stroke="#283a31" strokeWidth="2" /><g fill="#283a31"><circle cx="-29" cy="-29" r="7" /><circle cx="21" cy="-29" r="7" /><circle cx="-4" cy="-4" r="7" /><circle cx="-29" cy="21" r="7" /><circle cx="21" cy="21" r="7" /></g></g>
          <g transform="translate(241 153) rotate(15)"><rect x="-42" y="-42" width="92" height="92" rx="16" fill="#a3ad97" /><rect x="-47" y="-50" width="92" height="92" rx="16" fill="#bf5036" stroke="#713624" strokeWidth="2" /><g fill="#fff4de"><circle cx="-23" cy="-26" r="7" /><circle cx="21" cy="18" r="7" /></g></g>
          <g stroke="#627764" strokeWidth="1.45" strokeLinecap="round"><path d="M290 80h18m-9-9v18M60 58h14m-7-7v14m250 155h14m-7-7v14" /><circle cx="55" cy="193" r="2.4" /><circle cx="355" cy="143" r="2.4" /></g>
          <text x="43" y="247">FIG. 01</text><text x="365" y="247" textAnchor="end">RANDOM WALK</text>
        </svg></div>
      </div>
      <Section id="play" number="01" title="One turn at a time"><TurnExplorer /></Section>
      <Section id="dice" number="02" kicker="Dice probabilities" title="What are the odds of each roll?" intro="A probability distribution tells you how likely each outcome is. See how equally likely die faces turn into unequally likely sums, then how rerolls change the odds of moving each distance."><DiceChart /></Section>
      <section className="chapter" id="states" aria-labelledby="states-title">
        <FlattenExplorer heading={<SectionHeading id="states" number="03" kicker="Numbering the states" title="From a square to a vector" intro="Give each board state a fixed position in the vector." />} />
        <article className="card inline-notes" aria-labelledby="jail-title"><p className="eyebrow">Model assumption</p><h3 id="jail-title">Why Jail needs two extra states</h3>
          <p>In this model, your chance of leaving Jail depends on how long you’ve been there. States 40 and 41 track your first and second turns in Jail. Doubles release you for a fresh turn from Just Visiting; if you miss twice, your turn ends in Just Visiting instead. Go to Jail is a tile, but it’s never an end-of-turn destination.</p>
        </article>
      </section>
      <section className="chapter" id="matrix" aria-labelledby="matrix-title">
        <SectionHeading id="matrix" number="04" kicker="The Markov chain" title="Put every move in a matrix" />
        <article className="card inline-notes matrix-theory" aria-labelledby="multiply-title">
          <h3 id="multiply-title">How a transition matrix works</h3>
          <p>A <strong>probability distribution</strong> tells you how likely you are to be in each state. Write those probabilities as a column vector <MathText tex="\mathbf{v}" />, with one entry per state and all entries adding to 1. If you know you’re on Go, the entry for Go is 1 and the rest are 0.</p>
          <p>A <strong>transition matrix</strong> <MathText tex="T" /> tells you what can happen in one step. Column <MathText tex="j" /> is the distribution after starting in state <MathText tex="j" />; its entry <MathText tex="T_{ij}" /> is the chance of ending in state <MathText tex="i" />. Each column adds to 1.</p>
          <p>If you could be in several starting states, weight each column by the chance of starting there, then add them. That’s what multiplying <MathText tex="T" /> by <MathText tex="\mathbf{v}" /> does:</p>
          <MathText tex="\mathbf{v}_{\text{next}}=T\mathbf{v}" display />
          <h3 className="theory-subheading">After more than one turn</h3>
          <p>Apply the same matrix again for each turn. Starting with <MathText tex="\mathbf{v}_0" />, two turns give <MathText tex="T(T\mathbf{v}_0)=T^2\mathbf{v}_0" />. After <MathText tex="n" /> turns, the distribution is:</p>
          <MathText tex="\mathbf{v}_n=T^n\mathbf{v}_0" display />
        </article>
        <DiceMatrixBuilder heading={<h3 className="builder-heading">Build Monopoly’s transition matrix</h3>} />
        <p className="builder-summary">Columns are starting tiles; rows are destinations. From tile <MathText tex="j" />, a roll of <MathText tex="r" /> lands in row <MathText tex="(j+r)\bmod 40" />. We’ll add Jail next.</p>
        <MatrixExplorer baseline />
        <article className="card inline-notes matrix-adjustment" aria-labelledby="cards-title"><h3 id="cards-title">Jail, Chance, and Community Chest</h3>
          <ul className="movement-rules">
            <li><strong>Three doubles in a row</strong> send you straight to Jail (40).</li>
            <li><strong>In Jail:</strong> Roll doubles to take a fresh turn from Just Visiting. Miss once and stay in Jail (41). Miss twice and end your turn on Just Visiting.</li>
            <li><strong>Go to Jail:</strong> Land on tile 30 and go straight to Jail (40).</li>
            <li><strong>Community Chest:</strong> One card sends you to Go, one sends you to Jail, and the other 15 don’t move you.</li>
            <li><strong>Chance:</strong> Nine of the 16 cards move you. Six send you to named spaces, two send you to the next railroad or utility, and one sends you back three spaces. If you land on Community Chest, draw a card there too.</li>
          </ul>
          <p>Call the matrix for dice and Jail stays <MathText tex="B" />. A second matrix, <MathText tex="A" />, handles what happens when you land on Go to Jail or draw a card. Together they give the full transition matrix:</p>
          <MathText tex="T=AB" display />
        </article>
        <MatrixExplorer />
      </section>
      <Section id="heatmap" number="05" kicker="The long run" title="Where do you end up?" intro="What distribution stays the same from one turn to the next?"><EigenNotes /><HeatExplorer /><RentNote /></Section>
      <Section id="travel" number="06" kicker="Expected travel time" title="How long until you get there?" intro="This is the average wait for your first arrival at a chosen space at the end of a turn. It counts all the possible detours, not just the distance around the board.">
        <TravelExplorer />
        <article className="card inline-notes" aria-labelledby="arrival-title"><p className="eyebrow">First-step equation</p><h3 id="arrival-title">Count one turn, then look again.</h3>
          <p>For a fixed destination, let <MathText tex="h_j" /> be the expected time from state <MathText tex="j" />. It’s zero if you’re already there. Otherwise, spend one turn and add the expected time from wherever that turn ends, weighted by the transition probabilities.</p>
          <MathText tex="h_j=1+\sum_{k=0}^{41}T_{kj}h_k" display />
          <p>Solving those equations gives the estimates above. Go to Jail is the exception: a turn cannot end on that tile, so its first-arrival time is infinite unless you start there.</p>
        </article>
      </Section>
    </main>
    <footer className="site-footer"><div className="wrap"><span>Adapted from Andrew Bauer’s Monopoly notebook.</span><a className="text-link" href="#top">Back to top ↑</a></div></footer>
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
