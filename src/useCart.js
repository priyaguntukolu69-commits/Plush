import { useEffect, useState } from 'react'
import { FLAVOURS, byId, PACK_SIZE } from './flavours.js'

const KEY = 'plunk-cart-v1'
const valid = (cans) => Array.isArray(cans) && cans.length <= PACK_SIZE && cans.every((id) => byId[id])

function load() {
  try {
    const s = window.claude?.hot?.data?.cart ?? JSON.parse(localStorage.getItem(KEY))
    if (s && valid(s.pack) && s.packs.every((p) => valid(p.cans))) return s
  } catch { /* storage unavailable or unreadable */ }
  return { pack: [], packs: [] }
}

export function useCart() {
  const [s, set] = useState(load)
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* private mode */ }
    window.claude?.hot?.snapshot?.(() => ({ cart: s }))
  }, [s])

  const pack = (fn) => set((c) => ({ ...c, pack: fn(c.pack) }))
  return {
    ...s,
    add: (id) => pack((p) => (p.length < PACK_SIZE ? [...p, id] : p)),
    removeAt: (i) => pack((p) => p.filter((_, k) => k !== i)),
    removeOne: (id) => pack((p) => { const i = p.lastIndexOf(id); return p.filter((_, k) => k !== i) }),
    fill: () => pack((p) => {
      const out = [...p]
      while (out.length < PACK_SIZE) {
        const count = (id) => out.filter((x) => x === id).length
        out.push(FLAVOURS.reduce((a, b) => (count(b.id) < count(a.id) ? b : a)).id)
      }
      return out
    }),
    stock: () => set((c) => {
      if (c.pack.length !== PACK_SIZE) return c
      const sig = (cans) => [...cans].sort().join()
      const same = c.packs.find((p) => sig(p.cans) === sig(c.pack))
      return {
        pack: [],
        packs: same ? c.packs.map((p) => (p === same ? { ...p, qty: p.qty + 1 } : p))
          : [...c.packs, { key: Date.now(), cans: c.pack, qty: 1 }],
      }
    }),
    setQty: (key, qty) => set((c) => ({ ...c, packs: c.packs.map((p) => (p.key === key ? { ...p, qty } : p)).filter((p) => p.qty > 0) })),
    clearPacks: () => set((c) => ({ ...c, packs: [] })),
  }
}
