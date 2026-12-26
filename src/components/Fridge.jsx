import { useEffect, useRef, useState } from 'react'
import { FLAVOURS, byId, PACK_SIZE, PACK_PRICE } from '../flavours.js'

export function Slots({ pack, shots, onRemove }) {
  return (
    <div className="shelves">
      {[0, 1, 2].map((row) => (
        <div className="rack" key={row}>
          {[0, 1, 2, 3].map((col) => {
            const i = row * 4 + col, id = pack[i]
            return id ? (
              <button key={i + id} className="slot full" onClick={() => onRemove(i)} aria-label={`Remove ${byId[id].name}`} title={`Remove ${byId[id].name}`}>
                {shots[id] ? <img src={shots[id]} alt="" /> : <i style={{ background: byId[id].liquid }} />}
              </button>
            ) : <span key={i} className="slot" aria-label="Empty slot" />
          })}
        </div>
      ))}
    </div>
  )
}

export function Counters({ pack, add, removeOne }) {
  return (
    <ul className="counters">
      {FLAVOURS.map((f) => {
        const n = pack.filter((x) => x === f.id).length
        return (
          <li key={f.id}>
            <b style={{ background: f.liquid }} />
            <span>{f.name}</span>
            <button onClick={() => removeOne(f.id)} disabled={!n} aria-label={`One less ${f.name}`}>−</button>
            <output>{n}</output>
            <button onClick={() => add(f.id)} disabled={pack.length >= PACK_SIZE} aria-label={`One more ${f.name}`}>+</button>
          </li>
        )
      })}
    </ul>
  )
}

export default function Fridge({ open, close, cart, shots }) {
  const { pack, packs, add, removeAt, removeOne, fill, stock, setQty } = cart
  const [ordered, setOrdered] = useState(false)
  const panel = useRef(null)
  const left = PACK_SIZE - pack.length
  const total = packs.reduce((s, p) => s + p.qty, 0) * PACK_PRICE

  useEffect(() => {
    if (!open) { setOrdered(false); return }
    const before = document.activeElement
    panel.current.focus()
    const key = (e) => e.key === 'Escape' && close()
    window.addEventListener('keydown', key)
    return () => { window.removeEventListener('keydown', key); before?.focus?.() }
  }, [open])

  return (
    <div className={`fridge-wrap ${open ? 'open' : ''}`} inert={!open}>
      <div className="scrim" onClick={close} />
      <aside className="fridge" ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Your fridge">
        <header>
          <h2>Your fridge</h2>
          <button className="ghost" onClick={close}>Close door</button>
        </header>
        <div className="fridge-body">
          <Slots pack={pack} shots={shots} onRemove={removeAt} />
          <p className="status">{left ? `${left} more ${left === 1 ? 'can' : 'cans'} to fill this 12-pack` : 'Full. Stock it to start another.'}</p>
          <Counters pack={pack} add={add} removeOne={removeOne} />
          <div className="row">
            <button className="ghost" onClick={fill} disabled={!left}>Fill the rest evenly</button>
            <button className="solid" onClick={stock} disabled={!!left}>Stock this 12-pack</button>
          </div>

          {packs.length > 0 && <h3>Stocked packs</h3>}
          {packs.map((p) => (
            <div className="pack" key={p.key}>
              <div>
                <div className="strip" aria-hidden="true">{p.cans.map((id, i) => <b key={i} style={{ background: byId[id].liquid }} />)}</div>
                <small>{FLAVOURS.filter((f) => p.cans.includes(f.id)).map((f) => `${p.cans.filter((x) => x === f.id).length} ${f.name.toLowerCase()}`).join(', ')}</small>
              </div>
              <div className="qty">
                <button onClick={() => setQty(p.key, p.qty - 1)} aria-label={p.qty === 1 ? 'Remove pack' : 'One less pack'}>−</button>
                <output>{p.qty}</output>
                <button onClick={() => setQty(p.key, p.qty + 1)} aria-label="One more pack">+</button>
              </div>
            </div>
          ))}
        </div>
        <footer>
          {ordered ? (
            <p role="status"><strong>Demo order placed.</strong> Nothing was charged and nothing will ship.</p>
          ) : (
            <>
              <div className="total"><span>Total</span><strong>${total.toFixed(2)}</strong></div>
              <button className="solid wide" disabled={!total} onClick={() => { setOrdered(true); cart.clearPacks() }}>Place demo order</button>
              <small>Plunk is an invented brand. No payment is taken.</small>
            </>
          )}
        </footer>
      </aside>
    </div>
  )
}
