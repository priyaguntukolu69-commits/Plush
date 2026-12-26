import * as THREE from 'three'

export const X0 = -12, X1 = 12, Z0 = -12, Z1 = 1.6
const NX = 121, NZ = 86
const DX = (X1 - X0) / (NX - 1), DZ = (Z1 - Z0) / (NZ - 1)

/* A damped height-field wave equation on the CPU, so the can and fruit can
   float on exactly the surface that gets drawn. */
export function createWater(colors, calm) {
  const h = new Float32Array(NX * NZ), v = new Float32Array(NX * NZ)
  let time = 0
  const swell = (x, z) => (calm ? 0.25 : 1) *
    (0.045 * Math.sin(x * 1.3 + time * 1.6) + 0.035 * Math.sin(z * 1.9 - time * 1.2 + x * 0.4) + 0.02 * Math.sin((x + z) * 3.1 + time * 2.4))

  const geo = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, NX - 1, NZ - 1)
  geo.rotateX(-Math.PI / 2)
  geo.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2)
  const pos = geo.attributes.position, nor = geo.attributes.normal

  const uniforms = { uLiquid: { value: colors.liquid }, uDeep: { value: colors.deep }, uAir: { value: colors.air } }
  const surface = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true,
    vertexShader: `varying vec3 vN; varying vec3 vW;
      void main(){ vN = normal; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 uLiquid,uDeep,uAir; varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 n = normalize(vN), view = normalize(cameraPosition - vW);
        float fres = pow(1. - max(dot(n,view),0.), 3.4);
        vec3 c = mix(uLiquid, uDeep, clamp(n.z*2.3 + .28, 0., .92));
        c = mix(c, uAir, clamp(fres*.5 - n.z*1.2, 0., .78));
        vec3 r = reflect(-view, n);
        float spec1 = pow(max(dot(r, normalize(vec3(-.35,.5,-.8))),0.), 92.) * .95;
        float spec2 = pow(max(dot(r, normalize(vec3(.55,.72,-.4))),0.), 160.) * .7;
        c += vec3(1.) * (spec1 + spec2);
        c = mix(c, uAir, smoothstep(-6., -12., vW.z));
        gl_FragColor = vec4(c, mix(.86, 1., smoothstep(-1., -7., vW.z)));
        #include <colorspace_fragment>
      }`,
  }))
  surface.renderOrder = 2

  // The cut face of the drink, facing the viewer.
  const fgeo = new THREE.PlaneGeometry(X1 - X0, 1, NX - 1, 1)
  const fpos = fgeo.attributes.position
  for (let i = 0; i < NX; i++) {
    fpos.setXYZ(i, X0 + i * DX, 0, Z1)
    fpos.setXYZ(NX + i, X0 + i * DX, -14, Z1)
  }
  const front = new THREE.Mesh(fgeo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `varying float vD; varying float vX;
      void main(){ vD = 1. - uv.y; vX = position.x; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uLiquid,uDeep,uAir; varying float vD; varying float vX;
      void main(){
        float d = vD*14.;
        vec3 c = mix(uLiquid, uDeep, smoothstep(.1, 2.8, d));
        c += uAir * .12 * max(0., sin(vX*2.5 + sin(vX*.8)*3.2)) * (1. - smoothstep(0., 3.2, d));
        c += vec3(1.) * .08 * pow(max(0., sin(vX*4.2 - cos(vX*1.3)*2.0)), 6.) * (1. - smoothstep(0., 2.2, d));
        float lip = 1. - smoothstep(0., .005, vD);
        c = mix(c, uAir, lip*.94);
        gl_FragColor = vec4(c, max(mix(.52, .99, smoothstep(0., 2.2, d)), lip));
        #include <colorspace_fragment>
      }`,
  }))
  front.renderOrder = 3
  surface.frustumCulled = front.frustumCulled = false

  function disturb(x, z, amount, radius = 0.45) {
    const ci = Math.round((x - X0) / DX), cj = Math.round((z - Z0) / DZ)
    const ri = Math.ceil(radius / DX), rj = Math.ceil(radius / DZ)
    for (let j = Math.max(1, cj - rj); j <= Math.min(NZ - 2, cj + rj); j++)
      for (let i = Math.max(1, ci - ri); i <= Math.min(NX - 2, ci + ri); i++) {
        const d = Math.hypot((i - ci) * DX, (j - cj) * DZ) / radius
        if (d < 1) v[j * NX + i] += amount * 0.5 * (1 + Math.cos(Math.PI * d))
      }
  }

  function step(dt) {
    time += dt
    for (let j = 1; j < NZ - 1; j++)
      for (let i = 1; i < NX - 1; i++) {
        const k = j * NX + i
        v[k] = (v[k] + ((h[k - 1] + h[k + 1] + h[k - NX] + h[k + NX]) * 0.25 - h[k]) * 0.9) * 0.982
      }
    for (let k = 0; k < h.length; k++) h[k] = (h[k] + v[k]) * 0.998
    // open edges
    for (let i = 0; i < NX; i++) { h[i] = h[NX + i]; h[(NZ - 1) * NX + i] = h[(NZ - 2) * NX + i] }
  }

  function heightAt(x, z) {
    const fi = Math.min(NX - 1.001, Math.max(0, (x - X0) / DX)), fj = Math.min(NZ - 1.001, Math.max(0, (z - Z0) / DZ))
    const i = fi | 0, j = fj | 0, a = fi - i, b = fj - j, k = j * NX + i
    return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + NX] * (1 - a) + h[k + NX + 1] * a) * b + swell(x, z)
  }

  function sync() {
    const p = pos.array, n = nor.array
    for (let k = 0; k < h.length; k++) p[k * 3 + 1] = h[k] + swell(p[k * 3], p[k * 3 + 2])
    for (let j = 0; j < NZ; j++)
      for (let i = 0; i < NX; i++) {
        const k = j * NX + i
        const sx = (p[(i < NX - 1 ? k + 1 : k) * 3 + 1] - p[(i > 0 ? k - 1 : k) * 3 + 1]) / (2 * DX)
        const sz = (p[(j < NZ - 1 ? k + NX : k) * 3 + 1] - p[(j > 0 ? k - NX : k) * 3 + 1]) / (2 * DZ)
        const l = Math.hypot(sx, 1, sz)
        n[k * 3] = -sx / l; n[k * 3 + 1] = 1 / l; n[k * 3 + 2] = -sz / l
      }
    for (let i = 0; i < NX; i++) fpos.array[i * 3 + 1] = p[((NZ - 1) * NX + i) * 3 + 1]
    pos.needsUpdate = nor.needsUpdate = fpos.needsUpdate = true
  }

  return { surface, front, disturb, step, heightAt, sync }
}
