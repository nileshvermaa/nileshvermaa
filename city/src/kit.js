// Shared pieces: coloured geometry, windows, and the offline soft-light renderer.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { FontLoader } from 'three/addons/loaders/FontLoader.js'
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js'

export const TAU = Math.PI * 2, PX = 40, EL = Math.asin(0.6425), C = Math.SQRT1_2
export const CELL = 800 / (2 * C * PX), ROW = 2 * C * CELL * Math.sin(EL) * PX   // one diamond plot is 800 px wide and ROW px tall
/** Ground point under a pixel. */
export const at = (px, py) => { const u = px / (C * PX), v = py / (C * Math.sin(EL) * PX); return [(u + v) / 2, (v - u) / 2] }
export let night = false
export const setNight = (v) => { night = v }
let seed = 7
export const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
export const reseed = (n) => { seed = n }

const lit = new THREE.MeshLambertMaterial({ vertexColors: true }), glow = new THREE.MeshBasicMaterial({ vertexColors: true })
const paint = (g, color) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g }

/** Collects simple shapes into one mesh. y is always the underside. */
export class Kit {
  constructor() { this.solid = []; this.light = []; this.pools = []; this.stack = [new THREE.Matrix4()] }
  push(x = 0, y = 0, z = 0, ry = 0, s = 1) { this.stack.push(this.stack.at(-1).clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s)))); return this }
  pop() { this.stack.pop(); return this }
  add(g, color, m, shine) { g = paint(g, color); if (m) g.applyMatrix4(m); g.applyMatrix4(this.stack.at(-1)); (shine ? this.light : this.solid).push(g); return this }
  m(x, y, z, rx = 0, ry = 0, rz = 0) { return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)) }
  box(w, h, d, x, y, z, c, ry = 0, shine) { return this.add(new THREE.BoxGeometry(w, h, d), c, this.m(x, y + h / 2, z, 0, ry), shine) }
  cyl(r, h, x, y, z, c, r2 = r, n = 28, shine) { return this.add(new THREE.CylinderGeometry(r2, r, h, n), c, this.m(x, y + h / 2, z), shine) }
  ball(r, x, y, z, c, shine) { return this.add(new THREE.SphereGeometry(r, 24, 16), c, this.m(x, y, z), shine) }
  roof(w, h, d, x, y, z, c, ry = 0) { const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]); return this.add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), c, this.m(x, y, z, 0, ry)) }
  bar(a, b, r, c, shine) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), l = A.distanceTo(B), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); return this.add(new THREE.CylinderGeometry(r, r, l, 10), c, new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)), shine) }
  /** A window: dark glass by day; at night most are lit. */
  win(w, h, d, x, y, z, on = rnd() < 0.72) { const lamp = ['#ffd27a', '#ffc15c', '#ffe3a6', '#ffb347'][Math.floor(rnd() * 4)]; return night && on ? this.box(w, h, d, x, y, z, lamp, 0, true) : this.box(w, h, d, x, y, z, night ? '#1c2b45' : '#33507d') }
  tree(x, z, s = 1, c = '#3f9e6a') { this.cyl(0.09 * s, 0.6 * s, x, 0, z, '#7b5440'); this.ball(0.52 * s, x, 0.95 * s, z, c); this.ball(0.36 * s, x + 0.1 * s, 1.4 * s, z - 0.05 * s, c); return this }
  pine(x, z, s = 1, c = '#2f8465') { this.cyl(0.08 * s, 0.4 * s, x, 0, z, '#7b5440'); for (let i = 0; i < 3; i++) this.cyl((0.6 - i * 0.14) * s, 0.72 * s, x, (0.35 + i * 0.45) * s, z, c, 0.02, 18); return this }
  cloud(x, y, z, s = 1, c = '#ffffff') { for (const [a, b, d, r] of [[0, 0, 0, 0.8], [0.85, -0.12, 0, 0.6], [-0.85, -0.1, 0.05, 0.62], [0.35, 0.42, -0.1, 0.62], [-0.4, 0.32, 0.12, 0.55]]) this.ball(r * s, x + a * s, y + b * s, z + d * s, c); return this }
  lamp(x, z, h = 1.7) { this.cyl(0.045, h, x, 0, z, '#39425e'); this.ball(0.15, x, h + 0.08, z, night ? '#ffe2a0' : '#f7f3e4', night); return this.pool(x, z, 2.1) }
  pool(x, z, r, c = '#ffb95e', a = 0.5) { if (night) { const v = new THREE.Vector3(x, 0, z).applyMatrix4(this.stack.at(-1)); this.pools.push([v.x, v.y + 0.09, v.z, r, c, a]) } return this }
  house(x, z, w, d, h, wall, roof, ry = 0) { this.push(x, 0, z, ry); this.box(w, h, d, 0, 0, 0, wall); this.roof(w + 0.3, h * 0.65, d + 0.3, 0, h, 0, roof); this.box(0.36, 0.72, 0.06, 0, 0, d / 2, '#5c3a34'); this.win(0.34, 0.36, 0.06, -w * 0.3, h * 0.45, d / 2 + 0.01); this.win(0.34, 0.36, 0.06, w * 0.3, h * 0.45, d / 2 + 0.01); for (const s of [-0.24, 0.24]) this.win(0.06, 0.36, 0.34, w / 2 + 0.01, h * 0.45, s * d); return this.pop() }
  block(x, z, w, h, d, wall, { step = 0.62, top = wall } = {}) { this.box(w, h, d, x, 0, z, wall); this.box(w + 0.12, 0.12, d + 0.12, x, h, z, top); for (let y = 0.45; y < h - 0.35; y += step * 1.12) { for (let u = -w / 2 + 0.36; u <= w / 2 - 0.3; u += step) this.win(0.3, 0.38, 0.05, x + u, y, z + d / 2 + 0.01); for (let u = -d / 2 + 0.36; u <= d / 2 - 0.3; u += step) this.win(0.05, 0.38, 0.3, x + w / 2 + 0.01, y, z + u) } return this }
  car(x, z, ry, c, y = 0) { this.push(x, y, z, ry); this.box(1.25, 0.3, 0.62, 0, 0.13, 0, c); this.box(0.68, 0.27, 0.54, -0.06, 0.43, 0, night ? '#22304a' : '#2f4569'); this.box(0.6, 0.06, 0.5, -0.06, 0.69, 0, c); for (const a of [-0.38, 0.38]) for (const b of [-0.3, 0.3]) this.add(new THREE.CylinderGeometry(0.14, 0.14, 0.09, 14), '#20263a', this.m(a, 0.14, b, Math.PI / 2)); for (const b of [-0.2, 0.2]) { this.box(0.04, 0.1, 0.14, 0.63, 0.24, b, night ? '#fff3cf' : '#fff7dd', 0, night); this.box(0.04, 0.1, 0.14, -0.63, 0.24, b, '#ff4a3d', 0, night) } if (night) this.pool(1.25, 0, 0.95, '#ffe6a8', 0.55); return this.pop() }
  /** A word whose letters are buildings with windows. Runs along x, faces +z. */
  word(font, text, x, z, h, d, colours, gap = 0.28) {
    const size = h / 0.72; let u = x
    ;[...text].forEach((ch, k) => {
      const c = colours[k % colours.length], shapes = font.generateShapes(ch, size), g = new THREE.ExtrudeGeometry(shapes, { depth: d, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 20 }); g.computeBoundingBox(); const b = g.boundingBox.clone(), w = b.max.x - b.min.x
      this.add(g, c, this.m(u - b.min.x, -b.min.y, z - d / 2))
      const polys = shapes.map((s) => [s.getPoints(20), s.holes.map((q) => q.getPoints(20))]), inside = (px, py, P) => { let i = false; for (let a = 0, e = P.length - 1; a < P.length; e = a++) if (P[a].y > py !== P[e].y > py && px < ((P[e].x - P[a].x) * (py - P[a].y)) / (P[e].y - P[a].y) + P[a].x) i = !i; return i }, ok = (px, py) => polys.some(([o, H]) => inside(px, py, o) && !H.some((q) => inside(px, py, q)))
      const sx = 0.5, sy = 0.66, nx = Math.floor((w - 0.2) / sx), ox = b.min.x + (w - (nx - 1) * sx) / 2; for (let j = 0; j * sy < h - 0.5; j++) for (let i = 0; i < nx; i++) { const px = ox + i * sx, py = b.min.y + 0.5 + j * sy, m = 0.2; if ([[-m, -m - 0.05], [m, -m - 0.05], [-m, m + 0.05], [m, m + 0.05]].every(([a, e]) => ok(px + a, py + e))) this.win(0.23, 0.32, 0.06, u - b.min.x + px, py - b.min.y - 0.16, z + d / 2 + 0.04) }
      if (ok(b.max.x - 0.15, b.min.y + h * 0.3)) for (let y = 0.5; y < h - 0.4; y += sy) if (ok(b.max.x - 0.1, b.min.y + y) && ok(b.max.x - 0.1, b.min.y + y + 0.3)) for (let q = -d / 2 + 0.4; q <= d / 2 - 0.3; q += 0.55) this.win(0.06, 0.32, 0.23, u + w + 0.03, y, z + q)
      u += w + gap
    }); return u - gap
  }
  build() {
    const o = new THREE.Group(); if (this.solid.length) { const m = new THREE.Mesh(mergeGeometries(this.solid), lit); m.castShadow = m.receiveShadow = true; o.add(m) } if (this.light.length) o.add(new THREE.Mesh(mergeGeometries(this.light), glow))
    for (const [x, y, z, r, c, a] of this.pools) { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: disc(), color: c, transparent: true, opacity: a, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(x, y, z); o.add(m) }
    return o
  }
}
let discTex; const disc = () => { if (discTex) return discTex; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 10; i++) { const v = Math.round(255 * (1 - i / 10) ** 2.6); g.addColorStop(i / 10, `rgb(${v},${v},${v})`) }; x.fillStyle = g; x.fillRect(0, 0, 128, 128); return (discTex = new THREE.CanvasTexture(c)) }
export const beam = (len, r, c, a) => { const g = new THREE.ConeGeometry(r, len, 32, 1, true).translate(0, -len / 2, 0).rotateZ(Math.PI / 2); const p = g.attributes.position, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = 1 - Math.abs(p.getX(i)) / len; col.set([k, k, k], i * 3) } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, vertexColors: true, transparent: true, opacity: a, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })) }
export const loadFont = async (url) => new FontLoader().parse(new TTFLoader().parse(await (await fetch(url)).arrayBuffer()))

/** Averages many hard-shadowed renders, each lit from a slightly different sun and a different patch of sky. */
export class Lens {
  constructor(w, h) {
    this.w = w; this.h = h; const r = (this.r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true })); r.setSize(w, h, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.BasicShadowMap; r.autoClear = true
    this.cam = new THREE.OrthographicCamera(0, w / PX, 0, -h / PX, -200, 400); const d = new THREE.Vector3(Math.cos(EL) * C, Math.sin(EL), Math.cos(EL) * C); this.cam.position.copy(d.multiplyScalar(100)); this.cam.lookAt(0, 0, 0); this.cam.updateMatrixWorld()
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }); this.sum = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType })
    const quad = (m) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); return s }; this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
    this.addM = new THREE.ShaderMaterial({ uniforms: { t: { value: this.rt.texture } }, vertexShader: vs, fragmentShader: 'uniform sampler2D t;varying vec2 v;void main(){gl_FragColor=texture2D(t,v);}', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, transparent: true }); this.addS = quad(this.addM)
    this.outM = new THREE.ShaderMaterial({ uniforms: { t: { value: this.sum.texture }, n: { value: 1 } }, vertexShader: vs, fragmentShader: 'uniform sampler2D t;uniform float n;varying vec2 v;void main(){vec3 c=texture2D(t,v).rgb/n;c=c/(1.+max(vec3(0.),c-.8)*.55);c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.08);gl_FragColor=vec4(c,1.);}', depthTest: false }); this.outS = quad(this.outM)
    const L = () => { const l = new THREE.DirectionalLight(); l.castShadow = true; l.shadow.mapSize.set(4096, 4096); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.03; return l }; this.sun = L(); this.sky = L()
    const c = at(w / 2, h / 2); this.mid = new THREE.Vector3(c[0], 0, c[1]); const R = Math.hypot(w / PX, h / PX / Math.sin(EL)) / 2 + 6; for (const l of [this.sun, this.sky]) { Object.assign(l.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: R * 5 }); l.target.position.copy(this.mid); this.R = R }
  }
  shoot(scene, n, dark) {
    const r = this.r, day = !dark; scene.add(this.sun, this.sun.target, this.sky, this.sky.target); scene.background = new THREE.Color(0); this.sun.color.set(day ? '#ffe9c9' : '#c3ccff'); this.sky.color.set(day ? '#cfe0ff' : '#a3aeea'); this.sun.intensity = day ? 2.7 : 0.85; this.sky.intensity = day ? 2.7 : 1.15
    r.setRenderTarget(this.sum); r.setClearColor(0, 0); r.clear(); const base = new THREE.Vector3(...(day ? [-0.34, 1, 0.62] : [-0.3, 1, 0.55])).normalize()
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996, q = Math.sqrt((i + 0.5) / n), s = base.clone().add(new THREE.Vector3(Math.cos(a) * q * 0.055, 0, Math.sin(a) * q * 0.055)); this.sun.position.copy(this.mid).addScaledVector(s.normalize(), this.R * 2.4)
      const b = i * 2.39996 + 1.3, y = 0.16 + 0.84 * (((i * 7) % n) + 0.5) / n, k = Math.sqrt(1 - y * y); this.sky.position.copy(this.mid).addScaledVector(new THREE.Vector3(Math.cos(b) * k, y, Math.sin(b) * k), this.R * 2.4)
      this.cam.setViewOffset(this.w, this.h, ((i * 0.618) % 1) - 0.5, ((i * 0.3819 + 0.2) % 1) - 0.5, this.w, this.h); r.setRenderTarget(this.rt); r.setClearColor(0, 1); r.render(scene, this.cam)
      r.setRenderTarget(this.sum); r.autoClear = false; r.render(this.addS, this.flat); r.autoClear = true
    }
    this.outM.uniforms.n.value = n; r.setRenderTarget(null); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.render(this.outS, this.flat)
  }
}
