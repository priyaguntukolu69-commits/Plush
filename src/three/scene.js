import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { createWater } from './water.js'
import { createCan, CAN_H } from './can.js'
import { createFruit } from './fruit.js'
import { createFizz } from './fizz.js'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const clamp = THREE.MathUtils.clamp

function lights(scene, renderer) {
  const pm = new THREE.PMREMGenerator(renderer)
  const env = pm.fromScene(new RoomEnvironment(), 0.04).texture
  pm.dispose()
  scene.environment = env
  scene.environmentIntensity = 0.92
  const key = new THREE.DirectionalLight('#fffbf4', 2.05)
  key.position.set(-4.2, 6.5, 5.5)
  const rim = new THREE.DirectionalLight('#ffffff', 1.45)
  rim.position.set(5.2, 4.2, -3.5)
  scene.add(key, rim, new THREE.HemisphereLight('#ffffff', '#88666a', 0.65))
}

/* Still renders of the same 3D can, used by the shelf and the fridge. */
export function renderCanShots(flavours) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setSize(360, 624)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.06
  const scene = new THREE.Scene()
  lights(scene, renderer)
  const camera = new THREE.PerspectiveCamera(18, 360 / 624, 0.1, 50)
  camera.position.set(0, 1.35, 8.5); camera.lookAt(0, 0, 0)
  const can = createCan(flavours[0])
  scene.add(can)
  const out = {}
  for (const f of flavours) {
    can.userData.setFlavour(f)
    renderer.render(scene, camera)
    out[f.id] = renderer.domElement.toDataURL('image/png')
  }
  scene.environment.dispose()
  renderer.dispose()
  renderer.forceContextLoss()
  return out
}

export function createDrinkScene(canvas, flavour, { onPressure, onBurst } = {}) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.06
  const scene = new THREE.Scene()
  lights(scene, renderer)
  const camera = new THREE.PerspectiveCamera(31, 1, 0.1, 80)
  camera.position.set(0, 2.4, 10); camera.lookAt(0, 0.85, 0)

  // Scroll choreography state (0 = Hero top, 1 = Craft macro, 2+ = lower pages)
  let scrollTarget = 0, scrollSmooth = 0, extraSpin = 0

  const colors = { air: new THREE.Color(), liquid: new THREE.Color(), deep: new THREE.Color() }
  const paint = (f) => {
    colors.air.set(f.air); colors.liquid.set(f.liquid); colors.deep.set(f.deep)
    scene.background = colors.air
  }
  paint(flavour)

  const water = createWater(colors, calm)
  const can = createCan(flavour)
  const fruit = createFruit(flavour)
  const fizz = createFizz()
  fizz.uniforms.uColor.value.set(flavour.air)
  scene.add(water.surface, water.front, can, fruit.group, fizz.points)

  // ---- can rigid body -------------------------------------------------
  const body = { p: V(0, 0.35, 0), v: V(), w: V(), q: new THREE.Quaternion(), free: 0 }
  const rest = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.06, 0, -0.17))
  body.q.copy(rest)
  let halfW = 5, pressure = 0, burst = 0, wet = true, held = null, last = 0
  const axis = () => V(0, 1, 0).applyQuaternion(body.q)

  function addPressure(x) {
    if (burst > 0) return
    pressure = clamp(pressure + x, 0, 1)
    onPressure?.(pressure)
    if (pressure >= 1) pop()
  }
  function pop() {
    burst = calm ? 0.7 : 1.5
    pressure = 0
    onPressure?.(0)
    body.free = 1.8
    body.w.add(V((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 6, (Math.random() < 0.5 ? -1 : 1) * 7))
    body.v.y += 5
    water.disturb(body.p.x, body.p.z, -0.16, 1.4)
    fruit.splash(body.p.x, body.p.z, 1)
    onBurst?.()
  }
  function spray(dt) {
    const a = axis(), mouth = a.clone().multiplyScalar(CAN_H / 2).add(body.p)
    const n = Math.ceil((calm ? 150 : 600) * dt * Math.min(1, burst))
    for (let i = 0; i < n; i++) {
      const dir = a.clone().multiplyScalar(4 + Math.random() * 6).add(V((Math.random() - 0.5) * 3, Math.random() * 1.5, (Math.random() - 0.5) * 2))
      fizz.emit(1, mouth, dir, 0.04 + Math.random() ** 2 * 0.17, 0.7 + Math.random() * 1.4)
    }
    body.v.addScaledVector(a, -7 * dt * Math.min(1, burst))
    burst -= dt
  }

  function physics(dt) {
    const force = V(0, -14, 0), torque = V()
    let under = 0
    for (const s of [-1, -0.5, 0, 0.5, 1]) {
      const r = axis().multiplyScalar(s)
      const x = body.p.x + r.x, y = body.p.y + r.y, z = body.p.z + r.z
      const sub = clamp((water.heightAt(x, z) - y) / 0.5 + 0.5, 0, 1)
      under += sub / 5
      const f = V(0, (14 / 5) * 2.75 * sub, 0)
      force.add(f)
      torque.add(r.cross(f).multiplyScalar(0.12))
    }
    if (held) {
      // a stiff spring to the hand
      const to = held.target.clone().sub(body.p)
      force.copy(to.multiplyScalar(140)).addScaledVector(body.v, -18)
      torque.add(V(held.vel.y * 0.1, 0, -held.vel.x * 0.55))
    } else {
      force.addScaledVector(body.v, -(0.25 + under * 3.2))
      force.z += (0 - body.p.z) * 3
      if (body.free <= 0) force.x += (0 - body.p.x) * 0.5
    }
    // turn back to label-forward, loosely while thrown
    const err = rest.clone().multiply(body.q.clone().invert())
    if (err.w < 0) err.set(-err.x, -err.y, -err.z, -err.w)
    const k = held ? 22 : body.free > 0 ? 1.5 : 16
    torque.add(V(err.x, err.y, err.z).multiplyScalar(2 * k))
    body.w.addScaledVector(torque, dt).multiplyScalar(1 - (held ? 5 : body.free > 0 ? 0.6 : 3.2) * dt)
    body.v.addScaledVector(force, dt)
    body.p.addScaledVector(body.v, dt)
    const ang = body.w.length() * dt
    if (ang > 1e-5) body.q.premultiply(new THREE.Quaternion().setFromAxisAngle(body.w.clone().normalize(), ang)).normalize()
    body.free -= dt

    const wall = Math.max(0.3, halfW - 0.8)
    if (Math.abs(body.p.x) > wall) { body.p.x = Math.sign(body.p.x) * wall; body.v.x *= -0.6; body.w.z += body.v.x }
    if (body.p.y > 3.6) { body.p.y = 3.6; body.v.y *= -0.4 }
    if (body.p.y < -1.8) { body.p.y = -1.8; body.v.y = Math.abs(body.v.y) * 0.3 }

    // splash on entry, ripples while bobbing
    const nowWet = under > 0.12
    if (nowWet && !wet && body.v.y < -2) {
      const power = clamp(-body.v.y / 10, 0, 1)
      water.disturb(body.p.x, body.p.z, -0.2 * power, 1.1)
      fruit.splash(body.p.x, body.p.z, power)
      for (let i = 0; i < 140 * power; i++) {
        const a = Math.random() * 6.283, r = 0.6 + Math.random() * 0.4
        fizz.emit(1, V(body.p.x + Math.cos(a) * r, 0.05, body.p.z + Math.sin(a) * r * 0.6),
          V(Math.cos(a) * 2 * power, 2 + Math.random() * 5 * power, Math.sin(a) * power), 0.03 + Math.random() * 0.1, 1.5)
      }
      if (power > 0.55) addPressure(power * 0.3)
    }
    wet = nowWet
    if (wet) {
      water.disturb(body.p.x, body.p.z, clamp(body.v.y * 0.006, -0.02, 0.02) - Math.min(0.01, Math.hypot(body.v.x, body.v.z) * 0.004), 0.8)
      if (Math.random() < dt * 9) fizz.emit(2, V(body.p.x + (Math.random() - 0.5) * 1.2, -1.2, 0.75), V(0, 0.5, 0), 0.03 + Math.random() * 0.05, 4)
    }
    can.position.copy(body.p)
    can.quaternion.copy(body.q)
  }

  // ---- pointer ----------------------------------------------------------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2()
  const surfacePlane = new THREE.Plane(V(0, 1, 0), 0), frontPlane = new THREE.Plane(V(0, 0, 1), -1.6)
  let stir = null
  const aim = (e) => {
    const r = canvas.getBoundingClientRect()
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
  }
  const overCan = (e) => { aim(e); return ray.intersectObject(can, true).length > 0 }
  const onPlane = (plane) => ray.ray.intersectPlane(plane, V())
  // where the pointer meets the drink: the top surface, or the cut face below it
  function waterPoint() {
    const s = onPlane(surfacePlane)
    if (s && s.z <= 1.6) return s.z > -10 ? s : null
    const f = onPlane(frontPlane)
    return f && f.y < 0.2 ? V(f.x, 0, 1.1) : null
  }

  function down(e) {
    if (e.button > 0) return
    if (overCan(e)) {
      const plane = new THREE.Plane(V(0, 0, 1), -body.p.z)
      const hit = onPlane(plane)
      held = { plane, offset: body.p.clone().sub(hit), target: body.p.clone(), vel: V(), prev: hit, t: performance.now(), dir: V(), stroke: 0, turned: 0 }
      try { canvas.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ }
      canvas.style.cursor = 'grabbing'
    } else {
      aim(e)
      const p = waterPoint()
      if (p) { water.disturb(p.x, p.z, -0.1, 0.6); fruit.splash(p.x, p.z, 0.25); stir = { p, t: performance.now() } }
    }
  }
  function move(e) {
    const now = performance.now()
    if (held) {
      aim(e)
      const hit = onPlane(held.plane)
      if (!hit) return
      const dt = Math.max(0.008, (now - held.t) / 1000)
      const inst = hit.clone().sub(held.prev).divideScalar(dt)
      held.vel.lerp(inst, 0.5)
      held.target.copy(hit).add(held.offset)
      // a shake is quick back-and-forth strokes; measured by distance, so slow frames still count
      const d = hit.clone().sub(held.prev), len = d.length()
      if (len > 0.02) {
        d.divideScalar(len)
        if (held.dir.lengthSq() && d.dot(held.dir) < -0.35) {
          if (held.stroke > 0.3 && now - held.turned < 900) addPressure(0.13)
          held.turned = now; held.stroke = 0
        }
        held.dir.copy(d); held.stroke += len
      }
      held.prev = hit; held.t = now
      return
    }
    canvas.style.cursor = overCan(e) ? 'grab' : 'crosshair'
    const p = waterPoint()
    if (p && stir) {
      const dt = Math.max(0.008, (now - stir.t) / 1000)
      const vx = clamp((p.x - stir.p.x) / dt, -14, 14), vz = clamp((p.z - stir.p.z) / dt, -14, 14)
      const sp = Math.hypot(vx, vz)
      if (sp > 0.2) {
        water.disturb(p.x, p.z, -Math.min(0.05, sp * (e.buttons ? 0.006 : 0.0025)), 0.45)
        fruit.push(p.x, p.z, vx, vz)
        if (e.buttons && Math.random() < 0.5) fizz.emit(2, V(p.x, -0.6 - Math.random(), 1.65), V(0, 0.8, 0), 0.04 + Math.random() * 0.06, 2)
      }
    }
    stir = p ? { p, t: now } : null
  }
  function up() {
    if (held) {
      const stale = performance.now() - held.t > 90
      if (!stale) {
        body.v.copy(held.vel).clampLength(0, 16)
        body.w.add(V(0, held.vel.x * 0.25, -held.vel.x * 0.45))
        if (held.vel.length() > 5) body.free = 1.6
      }
      held = null
      canvas.style.cursor = 'grab'
    }
    stir = null
  }
  const touch = (e) => { if (e.cancelable && (held || overCan(e.touches[0]))) e.preventDefault() }
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  canvas.addEventListener('pointerleave', () => { if (!held) stir = null })
  canvas.addEventListener('touchstart', touch, { passive: false })
  canvas.addEventListener('touchmove', touch, { passive: false })

  // ---- loop ------------------------------------------------------------
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.fov = Math.max(31, THREE.MathUtils.radToDeg(2 * Math.atan(2.3 / (10 * camera.aspect))))
    camera.updateProjectionMatrix()
    halfW = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 10 * camera.aspect
    fizz.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  resize()

  // Always render while mounted because the fixed 3D stage stays alive across multi-scrolling pages
  const camTarget = V(0, 0.85, 0)
  let acc = 0
  renderer.setAnimationLoop((t) => {
    acc += Math.min(0.05, (t - last) / 1000 || 0)
    last = t
    scrollSmooth += (scrollTarget - scrollSmooth) * Math.min(1, 0.085)
    extraSpin *= 0.94

    // Choreography between Hero (0) -> Craft 3D Macro (1) -> Ambient scroll view (2+)
    // Shift camera/target slightly +X so the hero can (at x=0) sits cleanly on the LEFT beside the Craft card!
    const craftAmt = clamp(scrollSmooth, 0, 1)
    const afterAmt = clamp(scrollSmooth - 1, 0, 1)
    const isDesktop = camera.aspect >= 0.88
    const macroX = isDesktop ? 1.65 : 0
    const macroZ = isDesktop ? 6.9 : 7.8
    const camX = THREE.MathUtils.lerp(0, macroX, craftAmt) + THREE.MathUtils.lerp(0, -1.0, afterAmt)
    const camY = THREE.MathUtils.lerp(2.4, 1.45, craftAmt) + THREE.MathUtils.lerp(0, 1.4, afterAmt)
    const camZ = THREE.MathUtils.lerp(10, macroZ, craftAmt) + THREE.MathUtils.lerp(0, 2.8, afterAmt)
    camera.position.set(camX, camY, camZ)
    camTarget.set(
      THREE.MathUtils.lerp(0, isDesktop ? 1.35 : 0, craftAmt),
      THREE.MathUtils.lerp(0.85, 0.56, craftAmt),
      0
    )
    camera.lookAt(camTarget)

    const STEP = 1 / 60
    while (acc >= STEP) {
      water.step(STEP)
      physics(STEP)
      fruit.step(STEP, water, body.p, halfW)
      if (burst > 0) spray(STEP)
      else if (pressure > 0 && !held) { pressure = Math.max(0, pressure - STEP * 0.18); onPressure?.(pressure) }
      fizz.step(STEP, water)
      acc -= STEP
    }
    // Apply smooth showcase spin while scrolling through Craft page
    if (craftAmt > 0.05 && !held) {
      const spinY = craftAmt * Math.PI * 2 + extraSpin
      const qSpin = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), spinY)
      can.quaternion.multiply(qSpin)
      can.position.y += craftAmt * 0.55 * (1 - afterAmt * 0.5)
    } else if (Math.abs(extraSpin) > 0.005) {
      can.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), extraSpin))
    }

    water.sync()
    renderer.render(scene, camera)
  })

  return {
    setFlavour(f) {
      paint(f)
      can.userData.setFlavour(f)
      fruit.set(f)
      fizz.uniforms.uColor.value.set(f.air)
      body.p.set(0, 1.1, 0); body.v.set(0, -1, 0); body.w.set(0, 0, 0); body.q.copy(rest)
      wet = false
    },
    setScrollProgress(p) {
      scrollTarget = clamp(p, 0, 3)
    },
    spinShowcase() {
      extraSpin += Math.PI * 2
      body.w.y += 6.5
    },
    shake() { body.w.z += (Math.random() < 0.5 ? -5 : 5); body.v.y += 3; addPressure(0.36) },
    stir() {
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047, x = Math.cos(a) * 2.4, z = Math.sin(a) * 1.4 - 1.2
        water.disturb(x, z, -0.09, 0.8)
        fruit.push(x, z, -Math.sin(a) * 9, Math.cos(a) * 7)
      }
    },
    state: () => ({ can: body.p.toArray(), pressure, burst }),
    canScreen() {
      const p = body.p.clone().project(camera), r = canvas.getBoundingClientRect()
      return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height }
    },
    dispose() {
      renderer.setAnimationLoop(null)
      ro.disconnect()
      renderer.dispose()
    },
  }
}
