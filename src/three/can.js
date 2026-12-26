import * as THREE from 'three'

export const CAN_R = 0.66, CAN_H = 2.4

function labelTexture(f) {
  const c = document.createElement('canvas')
  c.width = 2048; c.height = 880
  const g = c.getContext('2d')
  const bg = g.createLinearGradient(0, 0, 0, c.height)
  bg.addColorStop(0, f.liquid); bg.addColorStop(1, f.deep)
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height)

  // subtle sheen stripes for extra cylindrical depth
  g.fillStyle = 'rgba(255,255,255,0.08)'
  g.fillRect(0, 0, c.width, 28)
  g.fillRect(0, c.height - 28, c.width, 28)

  // fruit motifs, repeated around the sides and back
  const motif = (x, y, r) => {
    g.save(); g.translate(x, y)
    if (f.fruit === 'berry') {
      for (let ring = 0; ring < 3; ring++) {
        const n = ring ? ring * 6 : 1
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2
          g.beginPath(); g.arc(Math.cos(a) * ring * r * 0.33, Math.sin(a) * ring * r * 0.38, r * 0.22, 0, 7)
          g.fillStyle = f.flesh; g.fill(); g.strokeStyle = f.air; g.lineWidth = 5; g.stroke()
        }
      }
    } else {
      g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = f.rind; g.fill()
      g.beginPath(); g.arc(0, 0, r * 0.86, 0, 7); g.fillStyle = '#fff6e4'; g.fill()
      for (let i = 0; i < 9; i++) {
        g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r * 0.76, i * 0.698 + 0.05, i * 0.698 + 0.65); g.closePath()
        g.fillStyle = f.flesh; g.fill()
      }
    }
    g.restore()
  }
  motif(160, 200, 172); motif(1920, 666, 200); motif(400, 746, 108); motif(1680, 146, 94)
  if (f.fruit === 'mint') for (const [x, y, a] of [[330, 440, -0.6], [1760, 386, 0.7], [1586, 746, 2.4]]) {
    g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#8ff0a4'
    g.beginPath(); g.moveTo(-120, 0); g.quadraticCurveTo(0, -100, 120, 0); g.quadraticCurveTo(0, 100, -120, 0); g.fill()
    g.strokeStyle = f.deep; g.lineWidth = 5; g.beginPath(); g.moveTo(-120, 0); g.lineTo(100, 0); g.stroke(); g.restore()
  }

  const cx = c.width / 2
  g.textAlign = 'center'; g.fillStyle = f.air
  g.font = '306px "Bagel Fat One", "Arial Black", sans-serif'
  g.fillText('plunk', cx, 400, 825)
  g.font = '800 84px Figtree, Arial, sans-serif'
  g.fillText(f.name, cx, 560, 720)
  g.font = '600 48px Figtree, Arial, sans-serif'
  g.fillText(`sparkling soda · 355 ml · ${f.kcal} kcal`, cx, 640, 740)
  for (let i = 0; i < 52; i++) {
    g.beginPath()
    g.arc(cx - 400 + ((i * 183) % 800), 694 + ((i * 71) % 146), 5 + ((i * 9) % 15), 0, 7)
    g.strokeStyle = f.air; g.lineWidth = 4; g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 16
  return t
}

export function createCan(flavour) {
  const group = new THREE.Group()
  const metal = new THREE.MeshStandardMaterial({ color: '#edf1f5', metalness: 1, roughness: 0.2, envMapIntensity: 1.25 })
  const R = CAN_R, H = CAN_H / 2
  const profile = [
    [0, -H + 0.12], [R * 0.55, -H + 0.08], [R * 0.74, -H], [R * 0.82, -H + 0.01], [R * 0.99, -H + 0.16],
    [R, -H + 0.24], [R, H - 0.3], [R * 0.97, H - 0.22], [R * 0.82, H - 0.05], [R * 0.83, H],
    [R * 0.79, H + 0.005], [R * 0.76, H - 0.055], [0, H - 0.055],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  group.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 96), metal))

  const tab = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 14, 32), metal)
  tab.rotation.x = Math.PI / 2; tab.scale.set(1, 1.35, 0.6); tab.position.set(0, H - 0.02, 0.1)
  const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.05, 24), metal)
  rivet.position.set(0, H - 0.035, -0.07)
  group.add(tab, rivet)

  const labelMat = new THREE.MeshStandardMaterial({ map: labelTexture(flavour), metalness: 0.28, roughness: 0.3, envMapIntensity: 0.88 })
  const label = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.004, R + 0.004, 1.82, 96, 1, true), labelMat)
  label.rotation.y = Math.PI
  label.position.y = -0.03
  group.add(label)

  // condensation beads with sharp studio specular highlights
  const drops = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 0.15, roughness: 0.03, transparent: true, opacity: 0.56, envMapIntensity: 2.6 }),
    300,
  )
  const m = new THREE.Object3D()
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < drops.count; i++) {
    const a = rnd() * Math.PI * 2, y = -0.9 + rnd() * 1.75, s = 0.008 + rnd() ** 4 * 0.038
    m.position.set(Math.sin(a) * (R + 0.008), y, Math.cos(a) * (R + 0.008))
    m.rotation.set(0, a, 0)
    m.scale.set(s, s * (1 + rnd() * 0.6), s * 0.45)
    m.updateMatrix()
    drops.setMatrixAt(i, m.matrix)
  }
  group.add(drops)

  group.userData.setFlavour = (f) => {
    labelMat.map.dispose()
    labelMat.map = labelTexture(f)
    labelMat.needsUpdate = true
  }
  return group
}
