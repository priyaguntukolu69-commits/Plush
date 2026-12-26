import * as THREE from 'three'

function sliceTexture(f) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  g.translate(128, 128)
  const disc = (r, col) => { g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = col; g.fill() }
  disc(128, f.rind); disc(112, '#fff5e0')
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2
    g.beginPath(); g.moveTo(Math.cos(a + 0.31) * 10, Math.sin(a + 0.31) * 10)
    g.arc(0, 0, 100, a + 0.05, a + 0.58); g.closePath(); g.fillStyle = f.flesh; g.fill()
    g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 3
    for (let k = -1; k <= 1; k++) {
      const b = a + 0.31 + k * 0.13
      g.beginPath(); g.moveTo(Math.cos(b) * 34, Math.sin(b) * 34); g.lineTo(Math.cos(b) * 84, Math.sin(b) * 84); g.stroke()
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.4, ...o })

function slice(f, tex) {
  const face = std({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.12 })
  return new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.13, 40), [std({ color: f.rind }), face, face])
}

function berry(f) {
  const n = 46
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.115, 12, 10), std({ color: f.flesh, roughness: 0.25, emissive: f.deep, emissiveIntensity: 0.25 }), n)
  const o = new THREE.Object3D()
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 1.75, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996
    o.position.set(Math.cos(a) * r * 0.27, y * 0.32, Math.sin(a) * r * 0.27)
    o.updateMatrix(); m.setMatrixAt(i, o.matrix)
  }
  return m
}

function leaf() {
  const s = new THREE.Shape()
  s.moveTo(-0.55, 0)
  s.quadraticCurveTo(-0.1, -0.45, 0.55, 0)
  s.quadraticCurveTo(-0.1, 0.45, -0.55, 0)
  const geo = new THREE.ShapeGeometry(s, 16)
  geo.rotateX(-Math.PI / 2)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, Math.abs(p.getZ(i)) * 0.35 + p.getX(i) ** 2 * 0.22)
  geo.computeVertexNormals()
  const g = new THREE.Group()
  const tilt = new THREE.Group()
  tilt.rotation.x = 0.4; tilt.position.y = 0.14; tilt.scale.setScalar(1.15)
  g.add(tilt)
  tilt.add(new THREE.Mesh(geo, std({ color: '#3fc75a', side: THREE.DoubleSide, roughness: 0.6 })))
  const vein = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 1.15, 6), std({ color: '#d8ffb0' }))
  vein.rotation.z = Math.PI / 2; vein.position.y = 0.045
  tilt.add(vein)
  return g
}

function ice() {
  const geo = new THREE.BoxGeometry(0.6, 0.6, 0.6, 6, 6, 6)
  const p = geo.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    c.copy(v).clampScalar(-0.2, 0.2)
    v.sub(c).setLength(0.1).add(c)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return new THREE.Mesh(geo, std({ color: '#ffffff', transparent: true, opacity: 0.45, roughness: 0.06, envMapIntensity: 2.2 }))
}

const SPOTS = [[-2.5, 0.5], [2.4, 0.7], [-4.4, -1.6], [4.3, -1.2], [-1.6, -2.6], [2.1, -3.2], [-6.2, -0.2], [6.1, -0.4], [-3.3, -4.4], [4.8, -4.8], [0.3, -5.5]]

export function createFruit(flavour) {
  const group = new THREE.Group()
  let bodies = []
  function set(f) {
    group.traverse((o) => {
      o.geometry?.dispose()
      for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose() }
    })
    group.clear()
    const tex = f.fruit === 'berry' ? null : sliceTexture(f)
    bodies = SPOTS.map(([x, z], i) => {
      let mesh, kind = 'fruit'
      if (i % 4 === 2) { mesh = ice(); kind = 'ice' }
      else if (f.fruit === 'berry') mesh = i % 5 === 3 ? leaf() : berry(f)
      else if (f.fruit === 'mint') mesh = i % 2 ? leaf() : slice(f, tex)
      else mesh = slice(f, tex)
      mesh.position.set(x, 0, z)
      group.add(mesh)
      return { mesh, kind, x, z, hx: x, hz: z, y: 0, vx: 0, vz: 0, vy: 0, yaw: i * 1.7, spin: 0.15 * (i % 2 ? 1 : -1), phase: i }
    })
  }
  set(flavour)

  const n = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), qy = new THREE.Quaternion()
  function step(dt, water, can, halfW) {
    for (const b of bodies) {
      // stay near a home spot, scaled so narrow screens still see fruit
      const s = Math.min(1, halfW / 5.5)
      b.vx += (b.hx * s - b.x) * 0.25 * dt; b.vz += (b.hz - b.z) * 0.25 * dt
      const dx = b.x - can.x, dz = b.z - can.z, d = Math.hypot(dx, dz)
      if (can.y < 1.4 && d < 1.25 && d > 0.001) { b.vx += (dx / d) * (1.25 - d) * 14 * dt; b.vz += (dz / d) * (1.25 - d) * 14 * dt }
      for (const o of bodies) {
        if (o === b) continue
        const ox = b.x - o.x, oz = b.z - o.z, od = Math.hypot(ox, oz)
        if (od < 0.9 && od > 0.001) { b.vx += (ox / od) * (0.9 - od) * 4 * dt; b.vz += (oz / od) * (0.9 - od) * 4 * dt }
      }
      b.vx *= 1 - 0.9 * dt; b.vz *= 1 - 0.9 * dt
      b.x += b.vx * dt; b.z += b.vz * dt
      b.z = Math.min(0.9, Math.max(-7, b.z))
      const h = water.heightAt(b.x, b.z) + 0.05
      if (b.y > h + 0.1) b.vy -= 12 * dt
      else b.vy += ((h - b.y) * 40 - b.vy * 5) * dt
      b.y += b.vy * dt
      b.spin += (Math.hypot(b.vx, b.vz) * 0.4 * Math.sign(b.spin || 1) - (b.spin - 0.15 * Math.sign(b.spin || 1))) * dt
      b.yaw += b.spin * dt
      n.set(water.heightAt(b.x - 0.3, b.z) - water.heightAt(b.x + 0.3, b.z), 0.6, water.heightAt(b.x, b.z - 0.3) - water.heightAt(b.x, b.z + 0.3)).normalize()
      q.setFromUnitVectors(up, n); qy.setFromAxisAngle(up, b.yaw)
      b.mesh.quaternion.slerp(q.multiply(qy), 0.2)
      b.mesh.position.set(b.x, b.y, b.z)
    }
  }
  function push(x, z, vx, vz) {
    for (const b of bodies) {
      const d = Math.hypot(b.x - x, b.z - z)
      if (d < 1.3) {
        const k = (1 - d / 1.3) * 0.22
        b.vx += vx * k; b.vz += vz * k; b.spin += (vx - vz) * k * 0.5
      }
    }
  }
  function splash(x, z, power) {
    for (const b of bodies) {
      const dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz) || 1
      if (d < 4) { const k = (1 - d / 4) * power; b.vx += (dx / d) * k * 5; b.vz += (dz / d) * k * 4; b.vy += k * 4; b.y += 0.12 }
    }
  }
  return { group, set, step, push, splash }
}
