import SearchBar from './SearchBar.jsx';
import { isLive } from '../data/provider.js';
import { sampleProperties } from '../data/sampleProperties.js';
import { date, money, moneyShort, number, pricePerSqft } from '../lib/format.js';

/*
 * Landing page options under review. Preview each at /#noir, /#editorial and /#product.
 * PIN(live-data): the sales shown here are sample homes. With real data, use recent sales from a
 * showcase area, or keep them as illustration.
 */

const byId = Object.fromEntries(sampleProperties.map((p) => [p.id, p]));
const sales = ['p02', 'p15', 'p17', 'p10', 'p03', 'p14'].map((id) => ({ ...byId[id], ppsf: pricePerSqft(byId[id]) }));
const MATCH = { p02: 97, p15: 94, p17: 91, p10: 89, p03: 86, p14: 84 };

function Logo({ invert = false, width = 120 }) {
  return (
    <p className={`wordmark ${invert ? 'wordmark--invert' : ''}`}>
      <img src="/brand/akin-logo.png" alt="Akin" width={width} height={Math.round((width * 44) / 136)} />
    </p>
  );
}

function Hint({ onOpen, className = '' }) {
  return isLive ? (
    <p className={`landing__hint ${className}`}>Type a street address. If it isn’t suggested, type the full address with city and state, then pick “Look up this exact address”.</p>
  ) : (
    <p className={`landing__hint ${className}`}>
      Sample data for now. Try <button type="button" className="linklike" onClick={() => onOpen('p01', '4512 J St')}>4512 J St</button> or{' '}
      <span className="nowrap"><button type="button" className="linklike" onClick={() => onOpen('p18', '2018 47th St')}>2018 47th St</button>.</span>
    </p>
  );
}

const specs = (p) => `${p.beds} bd · ${p.baths} ba · ${number(p.sqft)} sqft`;

/* ---------- Option A: Noir. Near-black, a red glow, floating glass comp cards. ---------- */
export function NoirLanding({ onOpen }) {
  return (
    <main className="noir">
      <div className="noir__glow" aria-hidden="true" />
      <header className="opt-nav">
        <Logo invert />
        <span className="opt-nav__tag">Comparable sales, instantly</span>
      </header>
      <section className="noir__grid">
        <div className="noir__pitch">
          <p className="eyebrow eyebrow--dark">Residential comps</p>
          <h1>Price it like you <em>know</em> the street.</h1>
          <p className="noir__lede">See what homes akin to yours sold for.</p>
          <SearchBar onSelect={onOpen} autoFocus />
          <Hint onOpen={onOpen} className="noir__hint" />
          <dl className="noir__stats">
            <div><dt>Sales matched</dt><dd>{sales.length * 3}</dd></div>
            <div><dt>Median $/sqft</dt><dd>$612</dd></div>
            <div><dt>Within</dt><dd>1 mi</dd></div>
          </dl>
        </div>
        <div className="noir__cards" aria-hidden="true">
          {sales.slice(0, 3).map((p, i) => (
            <article className="glass" key={p.id} style={{ '--i': i }}>
              <div className="glass__top">
                <span className="glass__status">Sold {date(p.date)}</span>
                <span className="glass__match">{MATCH[p.id]}% match</span>
              </div>
              <p className="glass__price">{money(p.price)}</p>
              <p className="glass__addr">{p.address.line}</p>
              <p className="glass__specs">{specs(p)}</p>
              <div className="glass__bar"><span style={{ width: `${MATCH[p.id]}%` }} /></div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

/* ---------- Option B: Editorial. Cream paper, serif headline, a sales ledger. ---------- */
export function EditorialLanding({ onOpen }) {
  return (
    <main className="ed">
      <header className="opt-nav opt-nav--rule">
        <Logo />
        <span className="opt-nav__tag">East Sacramento · Recorded sales, last 12 months</span>
      </header>
      <section className="ed__grid">
        <div className="ed__pitch">
          <h1>Homes akin to yours, <em>and what they sold for.</em></h1>
          <p className="ed__lede">Enter an address. Akin finds the closest matches by size, age and street, and prices them per square foot.</p>
          <SearchBar onSelect={onOpen} autoFocus />
          <Hint onOpen={onOpen} />
        </div>
        <figure className="ledger" aria-label="Example: recent sales near 4512 J St">
          <figcaption>
            <span>Comparable sales</span>
            <span>near 4512 J St</span>
          </figcaption>
          <table>
            <thead>
              <tr><th>Address</th><th>Sqft</th><th>$/sqft</th><th>Sold</th></tr>
            </thead>
            <tbody>
              {sales.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.address.line}</strong><span>{p.beds} bd · {p.baths} ba · {date(p.date)}</span></td>
                  <td>{number(p.sqft)}</td>
                  <td>${p.ppsf}</td>
                  <td className="ledger__price">{moneyShort(p.price)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><td>Yours · 4512 J St</td><td>1,840</td><td>× $612</td><td className="ledger__price">≈ $1.13M</td></tr>
            </tfoot>
          </table>
        </figure>
      </section>
    </main>
  );
}

/* ---------- Option C: Product. Centered pitch over a gradient, the results screen tilted below. ---------- */
export function ProductLanding({ onOpen }) {
  return (
    <main className="prod">
      <div className="prod__mesh" aria-hidden="true" />
      <header className="opt-nav">
        <Logo />
        <span className="opt-nav__tag">For agents, appraisers and owners</span>
      </header>
      <section className="prod__pitch">
        <p className="eyebrow">Comparable sales in seconds</p>
        <h1>See what homes akin to yours sold for.</h1>
        <div className="prod__search">
          <SearchBar onSelect={onOpen} autoFocus />
          <Hint onOpen={onOpen} />
        </div>
      </section>
      <div className="prod__stage" aria-hidden="true">
        <div className="prod__screen">
          <div className="prod__bar"><i /><i /><i /><span>akin · 4512 J St</span></div>
          <div className="prod__body">
            <aside className="prod__subject">
              <span className="prod__chip">Your home</span>
              <p className="prod__addr">4512 J St</p>
              <p className="prod__specs">3 bd · 2 ba · 1,840 sqft · 1938</p>
              <p className="prod__label">Estimated from 6 sales</p>
              <p className="prod__est">$1.08M – $1.18M</p>
              <div className="prod__range"><span /></div>
              <p className="prod__label">Median $612 / sqft</p>
            </aside>
            <div className="prod__list">
              {sales.slice(0, 4).map((p) => (
                <div className="prod__row" key={p.id}>
                  <div className="prod__thumb" />
                  <div>
                    <p className="prod__rowaddr">{p.address.line}</p>
                    <p className="prod__rowspecs">{specs(p)}</p>
                  </div>
                  <div className="prod__rowprice">
                    <strong>{moneyShort(p.price)}</strong>
                    <span>{MATCH[p.id]}% match</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
