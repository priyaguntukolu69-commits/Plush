import { useEffect, useRef, useState } from 'react'
import { FLAVOURS, byId, PACK_SIZE, PACK_PRICE } from './flavours.js'
import { createDrinkScene, renderCanShots } from './three/scene.js'
import { useCart } from './useCart.js'
import Flood from './components/Flood.jsx'
import Fridge, { Slots, Counters } from './components/Fridge.jsx'

const PAGES = [
  { id: 'top', num: '01', label: 'Drop' },
  { id: 'craft', num: '02', label: 'Craft' },
  { id: 'flavours', num: '03', label: 'Flavours' },
  { id: 'fizz', num: '04', label: 'Fizz' },
  { id: 'pack', num: '05', label: '12-pack' },
]

export default function App() {
  const [current, setCurrent] = useState(FLAVOURS[0])
  const [next, setNext] = useState(null)
  const [shots, setShots] = useState({})
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [noGl, setNoGl] = useState(false)
  const [activePage, setActivePage] = useState('top')
  const [isScrolled, setIsScrolled] = useState(false)
  const [scrollPct, setScrollPct] = useState(0)

  const canvas = useRef(null), scene = useRef(null), meter = useRef(null)
  const cart = useCart()
  const count = cart.pack.length + cart.packs.reduce((s, p) => s + p.qty * PACK_SIZE, 0)

  useEffect(() => {
    let dead = false, timer
    const fonts = Promise.all([
      document.fonts.load('100px "Bagel Fat One"'),
      document.fonts.load('800 40px Figtree'),
    ])
    Promise.race([fonts, new Promise((r) => setTimeout(r, 2500))]).catch(() => {}).then(() => {
      if (dead) return
      try {
        setShots(renderCanShots(FLAVOURS))
        scene.current = createDrinkScene(canvas.current, FLAVOURS[0], {
          onPressure: (p) => meter.current && (meter.current.style.transform = `scaleX(${p})`),
          onBurst: () => {
            setNote('Fizz burst!')
            clearTimeout(timer)
            timer = setTimeout(() => setNote(''), 1600)
          },
        })
        window.plunk = scene.current
      } catch (e) {
        console.error(e)
        setNoGl(true)
      }
    })
    return () => { dead = true; scene.current?.dispose() }
  }, [])

  useEffect(() => {
    const s = document.documentElement.style
    for (const k of ['air', 'liquid', 'deep', 'ink']) s.setProperty(`--${k}`, current[k])
  }, [current])

  // Drive 3D camera/can scroll choreography & active page progress rail
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      const vh = window.innerHeight || 800
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh)
      setIsScrolled(y > 60)
      setScrollPct(Math.min(1, Math.max(0, y / maxScroll)))

      // Progress 0 = Hero, 1 = Craft macro, 2+ = lower pages
      scene.current?.setScrollProgress(y / vh)

      let found = 'top'
      for (const p of PAGES) {
        const el = document.getElementById(p.id)
        if (!el) continue
        const rect = el.getBoundingClientRect()
        if (rect.top <= vh * 0.42) found = p.id
      }
      setActivePage(found)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    onScroll()
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  const choose = (f) => { if (!next && f.id !== current.id) setNext(f) }
  const float = (f) => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    choose(f)
  }
  const jumpTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <>
      {/* Persistent full-screen 3D WebGL stage choreographed across pages */}
      <div className={`drink-stage ${activePage === 'top' ? 'interactive' : 'ambient'}`} aria-hidden={activePage !== 'top'}>
        <canvas
          ref={canvas}
          className="drink"
          aria-label={`A can of ${current.name} floating in its drink. Drag to throw or shake it.`}
        />
      </div>

      <div inert={open}>
        {/* Sticky clarity navigation with live scroll progress line */}
        <header className={`site-nav ${isScrolled ? 'scrolled' : ''}`}>
          <a href="#top" className="logo">plunk</a>
          <nav className="nav-links" aria-label="Page sections">
            {PAGES.slice(1).map((p) => (
              <a
                key={p.id}
                href={`#${p.id}`}
                className={activePage === p.id ? 'active' : ''}
              >
                {p.label}
              </a>
            ))}
          </nav>
          <button className="fridge-btn" onClick={() => setOpen(true)}>
            Fridge <span key={count}>{count}</span>
          </button>
          <div className="scroll-bar" style={{ transform: `scaleX(${scrollPct})` }} aria-hidden="true" />
        </header>

        {/* Floating multi-page dot navigation rail */}
        <aside className="page-rail" aria-label="Quick page navigation">
          {PAGES.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`rail-dot ${activePage === p.id ? 'active' : ''}`}
              onClick={() => jumpTo(p.id)}
              title={`${p.num} · ${p.label}`}
              aria-label={`Go to ${p.label}`}
            >
              <span className="rail-label">{p.num} {p.label}</span>
              <i />
            </button>
          ))}
        </aside>

        <main>
          {/* PAGE 1: HERO — Interactive Floating 3D Can */}
          <section id="top" className="page hero">
            {noGl && (
              <p className="nogl">
                Your browser couldn’t start WebGL, so the floating can is off. The shop below still works.
              </p>
            )}
            <div className="headline">
              <span className="eyebrow">NO. {current.code} · {current.fizz} · {current.kcal} KCAL</span>
              <h1>Drop one in.</h1>
              <p>Grab the can, then throw it or shake it. Drag across the drink to stir.</p>
            </div>
            <div className="dock">
              <div className="tools">
                <button onClick={() => scene.current?.shake()}>Shake can</button>
                <div className="meter" aria-hidden="true"><i ref={meter} /></div>
                <button onClick={() => scene.current?.stir()}>Stir drink</button>
              </div>
              <div className="picker" role="group" aria-label="Flavour">
                {FLAVOURS.map((f) => (
                  <button key={f.id} aria-pressed={f.id === current.id} onClick={() => choose(f)}>
                    <b style={{ background: f.liquid }} />{f.name}
                  </button>
                ))}
              </div>
              <div className="dock-actions">
                <button
                  className="add"
                  onClick={() => {
                    cart.add(current.id)
                    setNote(
                      cart.pack.length >= PACK_SIZE
                        ? 'This pack is full. Open your fridge to stock it.'
                        : `${current.name} is in your fridge`
                    )
                    setTimeout(() => setNote(''), 1800)
                  }}
                >
                  Add {current.name.toLowerCase()} to your 12-pack
                </button>
                <button className="scroll-cue" onClick={() => jumpTo('craft')}>
                  Explore 3D craft ↓
                </button>
              </div>
            </div>
            <div className="toast" role="status">{note}</div>
          </section>

          {/* PAGE 2: CRAFT — Scroll-Choreographed 3D Macro Showcase */}
          <section id="craft" className="page craft-page">
            <div className="craft-spacer" aria-hidden="true" />
            <div className="craft-content">
              <span className="page-kicker">PAGE 02 · 3D CLARITY</span>
              <h2>Cold-pressed fruit in sharp focus.</h2>
              <p className="lead">
                Scroll to rotate our chilled 355 ml aluminum can up close—every condensation bead,
                brushed shoulder rim, and real citrus slice rendered live in crisp WebGL.
              </p>

              <div className="clarity-grid">
                <article className="glass-card">
                  <span className="card-num">01</span>
                  <h3>High-DPI Artwork</h3>
                  <p>2048px anisotropic canvas labels stay razor sharp at macro distance with embossed metallic sheen.</p>
                </article>
                <article className="glass-card">
                  <span className="card-num">02</span>
                  <h3>Studio 3-Point Rig</h3>
                  <p>Warm key, crisp rim backlight, and ACES Filmic tone mapping sculpt every rolled edge and droplet.</p>
                </article>
                <article className="glass-card">
                  <span className="card-num">03</span>
                  <h3>Real Wave Physics</h3>
                  <p>Custom damped height-field solver keeps floating ice, fruit slices, and the can locked to every ripple.</p>
                </article>
              </div>

              <div className="row craft-actions">
                <button className="solid" onClick={() => scene.current?.spinShowcase()}>
                  Spin 3D can 360°
                </button>
                <button className="ghost" onClick={() => jumpTo('flavours')}>
                  See all 4 flavours →
                </button>
              </div>
            </div>
          </section>

          {/* PAGE 3: FLAVOURS — High-Res Rendered 3D Can Shelf */}
          <section id="flavours" className="page shelf">
            <div className="section-head">
              <span className="page-kicker light">PAGE 03 · THE LINEUP</span>
              <h2>Four flavours, one fizzy shelf</h2>
              <p>Pick any can to flood the screen and drop it right into the live drink above.</p>
            </div>
            <ul>
              {FLAVOURS.map((f) => (
                <li key={f.id} style={{ '--c': f.liquid, '--d': f.deep, '--a': f.air }}>
                  <button className="shot" onClick={() => float(f)} aria-label={`Float ${f.name} in the drink`}>
                    {shots[f.id] && <img src={shots[f.id]} alt={`${f.name} can`} />}
                  </button>
                  <div className="spec-pills">
                    <span>{f.kcal} kcal</span>
                    <span>{f.sugar} sugar</span>
                    <span>{f.fizz}</span>
                  </div>
                  <h3>{f.name}</h3>
                  <p>{f.note}</p>
                  <div className="row">
                    <button className="solid" onClick={() => cart.add(f.id)} disabled={cart.pack.length >= PACK_SIZE}>
                      Add can
                    </button>
                    <button className="ghost" onClick={() => float(f)}>Float it</button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* PAGE 4: INSIDE THE FIZZ — Interactive Tasting Profile & Ingredients */}
          <section id="fizz" className="page fizz-page">
            <div className="fizz-panel">
              <div className="fizz-left">
                <span className="page-kicker">PAGE 04 · INSIDE THE FIZZ</span>
                <h2>{current.name}</h2>
                <p className="lead">{current.detail}</p>

                <div className="flavour-tabs" role="group" aria-label="Inspect flavour specs">
                  {FLAVOURS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`ftab ${f.id === current.id ? 'active' : ''}`}
                      onClick={() => choose(f)}
                    >
                      <b style={{ background: f.liquid }} />
                      {f.name}
                    </button>
                  ))}
                </div>

                <p className="ingredients">
                  <strong>Ingredients:</strong> {current.ingredients}
                </p>

                <div className="row" style={{ justifyContent: 'flex-start' }}>
                  <button className="solid" onClick={() => { scene.current?.shake(); scene.current?.shake(); scene.current?.shake() }}>
                    Trigger fizz burst
                  </button>
                  <button className="ghost" onClick={() => jumpTo('pack')}>
                    Build a 12-pack →
                  </button>
                </div>
              </div>

              <div className="fizz-right">
                <div className="stat-row">
                  <div className="stat-box"><strong>{current.kcal}</strong><span>kcal / can</span></div>
                  <div className="stat-box"><strong>{current.sugar}</strong><span>sugar</span></div>
                  <div className="stat-box"><strong>{current.fizz}</strong><span>carbonation</span></div>
                </div>

                <div className="profile-bars">
                  {[
                    ['Tartness', current.profile.tart],
                    ['Sweetness', current.profile.sweet],
                    ['Loud Fizz', current.profile.fizz],
                    ['Botanical Bite', current.profile.botanical],
                  ].map(([label, val]) => (
                    <div key={label} className="bar-item">
                      <div className="bar-meta">
                        <span>{label}</span>
                        <strong>{val}%</strong>
                      </div>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${val}%`, background: current.liquid }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* PAGE 5: MIX YOUR OWN 12-PACK — Builder + Multi-page Footer */}
          <section id="pack" className="page pack-page">
            <div className="builder">
              <div>
                <span className="page-kicker">PAGE 05 · BUILD & CHILL</span>
                <h2>Mix your own 12-pack</h2>
                <p>Any split of the four, ${PACK_PRICE} a pack. Tap a can in the rack to take it back out.</p>
                <Counters pack={cart.pack} add={cart.add} removeOne={cart.removeOne} />
                <div className="row">
                  <button className="ghost" onClick={cart.fill} disabled={cart.pack.length >= PACK_SIZE}>
                    Fill the rest evenly
                  </button>
                  <button className="solid" disabled={cart.pack.length < PACK_SIZE} onClick={() => { cart.stock(); setOpen(true) }}>
                    Stock this 12-pack
                  </button>
                </div>
              </div>
              <Slots pack={cart.pack} shots={shots} onRemove={cart.removeAt} />
            </div>

            <footer className="end">
              <div className="footer-inner">
                <a href="#top" className="logo">plunk</a>
                <div className="footer-links">
                  {PAGES.map((p) => (
                    <a key={p.id} href={`#${p.id}`}>{p.num} {p.label}</a>
                  ))}
                </div>
                <p>Plunk is an invented soda, made to play with. Checkout is a demo.</p>
              </div>
            </footer>
          </section>
        </main>
      </div>

      <Fridge open={open} close={() => setOpen(false)} cart={cart} shots={shots} />
      {next && (
        <Flood
          flavour={byId[next.id]}
          onCovered={() => { setCurrent(next); scene.current?.setFlavour(next) }}
          onDone={() => setNext(null)}
        />
      )}
    </>
  )
}
