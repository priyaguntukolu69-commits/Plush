import * as THREE from 'three'

/* One point cloud, three behaviours: spray (flies, falls), bubbles (rise under
   the surface) and dead slots waiting for reuse. */
export function createFizz() {
  const N = 1800, AMBIENT = 260
  const pos = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N)
  const vel = new Float32Array(N * 3), life = new Float32Array(N), type = new Uint8Array(N)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1))
  geo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1))
  const uniforms = { uScale: { value: 500 }, uColor: { value: new THREE.Color('#fff') } }
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute float size; attribute float alpha; varying float vA; uniform float uScale;
      void main(){ vA = alpha; vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = size*uScale/-mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uColor; varying float vA;
      void main(){ vec2 p = gl_PointCoord*2.-1.; float r = length(p); if(r>1.) discard;
        float ring = smoothstep(.45,.95,r)*.75 + .2;
        float glint = 1. - smoothstep(.08,.28,length(p - vec2(-.35,-.35)));
        gl_FragColor = vec4(mix(uColor, vec3(1.), glint), max(ring,glint)*vA);
        #include <colorspace_fragment>
      }`,
  }))
  points.renderOrder = 4
  points.frustumCulled = false
  let cursor = AMBIENT

  const rnd = (a) => (Math.random() - 0.5) * a
  function ambient(i, anywhere) {
    type[i] = 2
    pos[i * 3] = rnd(16); pos[i * 3 + 1] = anywhere ? -Math.random() * 6 : -5 - Math.random(); pos[i * 3 + 2] = 1.65
    vel[i * 3 + 1] = 0.35 + Math.random() * 0.8
    size[i] = 0.02 + Math.random() ** 3 * 0.09; alpha[i] = 0.55; life[i] = 99
  }
  for (let i = 0; i < AMBIENT; i++) ambient(i, true)

  function emit(kind, p, v, s, l) {
    const i = cursor
    cursor = cursor + 1 >= N ? AMBIENT : cursor + 1
    type[i] = kind
    pos.set([p.x, p.y, p.z], i * 3); vel.set([v.x, v.y, v.z], i * 3)
    size[i] = s; life[i] = l; alpha[i] = 1
  }

  function step(dt, water) {
    for (let i = 0; i < N; i++) {
      if (!type[i]) continue
      const a = i * 3
      life[i] -= dt
      if (type[i] === 1) {
        vel[a + 1] -= 9 * dt
        if (vel[a + 1] < 0 && pos[a + 1] < water.heightAt(pos[a], pos[a + 2]) && pos[a + 2] < 1.6) {
          if (Math.random() < 0.12) water.disturb(pos[a], pos[a + 2], -0.012, 0.25)
          life[i] = 0
        }
      } else {
        pos[a] += Math.sin(pos[a + 1] * 9 + i) * 0.12 * dt
        vel[a + 1] += dt * 0.25
        if (pos[a + 1] > water.heightAt(pos[a], Math.min(pos[a + 2], 1.6)) - 0.05) {
          if (i < AMBIENT) ambient(i); else life[i] = 0
        }
      }
      pos[a] += vel[a] * dt; pos[a + 1] += vel[a + 1] * dt; pos[a + 2] += vel[a + 2] * dt
      if (life[i] <= 0) { type[i] = 0; size[i] = 0 }
      else if (life[i] < 0.4) alpha[i] = life[i] / 0.4
    }
    geo.attributes.position.needsUpdate = geo.attributes.size.needsUpdate = geo.attributes.alpha.needsUpdate = true
  }
  return { points, emit, step, uniforms }
}
