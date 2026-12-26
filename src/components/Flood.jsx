import { useEffect, useRef } from 'react'

/* The flavour switch: the new drink pours up over the whole screen, the page
   changes underneath, then it drains away downward. */
export default function Flood({ flavour, onCovered, onDone }) {
  const ref = useRef(null)
  const cb = useRef({})
  cb.current = { onCovered, onDone }

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      cb.current.onCovered(); cb.current.onDone()
      return
    }
    const c = ref.current, g = c.getContext('2d')
    const W = (c.width = window.innerWidth), H = (c.height = window.innerHeight)
    const bubbles = Array.from({ length: 90 }, (_, i) => ({ x: Math.random() * W, y: Math.random() * H, r: 3 + Math.random() ** 3 * 26, s: 1 + Math.random() * 3, i }))
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
    const UP = 750, HOLD = 160, DOWN = 750, amp = Math.min(60, H * 0.07)
    let raf, start, covered = false

    const edge = (y, t, phase) => {
      const pts = []
      for (let x = -20; x <= W + 20; x += 16)
        pts.push([x, y + Math.sin(x / 110 + t / 130 + phase) * amp * 0.6 + Math.sin(x / 47 - t / 90) * amp * 0.25])
      return pts
    }
    const frame = (now) => {
      start ??= now
      const t = now - start
      const fill = ease(Math.min(1, t / UP)), drain = ease(Math.min(1, Math.max(0, (t - UP - HOLD) / DOWN)))
      const top = H + amp - fill * (H + amp * 2)
      const bottom = drain * (H + amp * 2) - amp
      g.clearRect(0, 0, W, H)
      g.save()
      g.beginPath()
      if (drain === 0) {
        edge(top, t, 0).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
        g.lineTo(W + 20, H + 20); g.lineTo(-20, H + 20)
      } else {
        edge(bottom, t, 2).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
        g.lineTo(W + 20, H + amp + 20); g.lineTo(-20, H + amp + 20)
      }
      g.closePath()
      const grad = g.createLinearGradient(0, 0, 0, H)
      grad.addColorStop(0, flavour.liquid); grad.addColorStop(1, flavour.deep)
      g.fillStyle = grad; g.fill()
      g.lineWidth = 10; g.strokeStyle = flavour.air; g.stroke()
      g.clip()
      g.lineWidth = 2
      for (const b of bubbles) {
        const y = (((b.y - t * 0.22 * b.s) % H) + H) % H
        g.beginPath(); g.arc(b.x + Math.sin(t / 200 + b.i) * 6, y, b.r, 0, 7); g.stroke()
      }
      if (drain === 0) {
        g.globalAlpha = Math.max(0, (fill - 0.55) / 0.45)
        g.fillStyle = flavour.air; g.textAlign = 'center'
        g.font = `${Math.min(W / 7, 130)}px "Bagel Fat One", sans-serif`
        g.fillText(flavour.name, W / 2, H / 2)
      }
      g.restore()
      if (!covered && t >= UP) { covered = true; cb.current.onCovered() }
      if (t < UP + HOLD + DOWN) raf = requestAnimationFrame(frame)
      else cb.current.onDone()
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [flavour])

  return <canvas ref={ref} className="flood" aria-hidden="true" />
}
