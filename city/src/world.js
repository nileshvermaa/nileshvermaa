import * as THREE from 'three'
import { CELL, Kit, Lens, PX, ROW, at, loadFont, night, reseed, rnd, setNight } from './kit.js'
import * as D from './districts.js'

const Q = new URLSearchParams(location.search), kind = Q.get('scene') ?? 'city', dark = Q.has('night'), W = 1600; setNight(dark)
const font = await loadFont('/ArchivoBlack.ttf'), scene = new THREE.Scene(), moves = [], ROAD = 1.9, ink = dark ? '#eef2ff' : '#17203f'
const roadC = '#525d80', kerb = '#dfe4f2', grass = '#79c98f', big = new Kit(); reseed(42)

/** Every tile: name, line under it, ground colour, model. Order is reading order, two to a row. */
const tiles = [
  ['CloudCraft', 'Break the cloud', '#c3d5ff', D.cloudcraft], ['Plot Studio', 'Draw it, walk it', '#3568e8', D.plot],
  ['X402', 'Toll gate for APIs', '#ffe9ad', () => D.toll(font)], ['Sentinel', 'Security testing', '#a9dfb4', D.sentinel],
  ['EffortPilot', 'Learns to estimate', '#ffd0bd', D.effort], ['3D Assets', '17 live pieces', '#dccbff', D.museum],
  ['Reel MCP', 'Prompt to film', '#a7b0d8', D.cinema], ['Off The Rails', 'Coaster game', '#ffcfe2', D.coaster],
  ['Arrakis', 'Cross the sand', '#f2a65a', D.dunes], ['Living Island', 'Grow a village', '#54bfe8', D.island],
  ['Email me', 'Let’s build', '#ffd6d0', () => D.letterTower(font, '@', ['#ff5b4d'], D.letters)], ['LinkedIn', 'Say hello', '#bfe0ff', () => D.letterTower(font, 'in', ['#2f7bff', '#2f7bff'], D.people)],
]
const TOP = kind === 'hero' ? 0 : 116, H = kind === 'hero' ? 1140 : TOP + (tiles.length / 2) * ROW   // headroom for tall things in the first row
const lane = (axis, k, colour, dir, phase, step = CELL) => {   // one car per block, moving one block per loop
  const o = new Kit(), n = 9; for (let i = -n; i <= n; i++) o.car(i * step, 0, dir > 0 ? 0 : Math.PI, colour); const g = o.build(); scene.add(g); if (axis === 'z') g.rotation.y = -Math.PI / 2
  moves.push((t) => { const s = (dir * (t + phase)) * step; axis === 'x' ? g.position.set(mid[0] + s, 0.06, k + dir * 0.42) : g.position.set(k - dir * 0.42, 0.06, mid[1] + s) })
}
const centre = at(W / 2, H / 2), half = CELL / 2, base = at(400, TOP + ROW / 2), mid = [base[0] + Math.round((centre[0] - base[0]) / CELL) * CELL, base[1] + Math.round((centre[1] - base[1]) / CELL) * CELL]
big.box(260, 0.02, 260, centre[0], -0.02, centre[1], grass)

if (kind === 'city') {
  const n = 9; for (let i = -n; i <= n; i++) {
    const x = mid[0] + half + i * CELL, z = mid[1] + half + i * CELL
    for (const [w, d, X, Z] of [[ROAD, 260, x, centre[1]], [260, ROAD, centre[0], z]]) { big.box(w + (w > 200 ? 0 : 0.36), 0.03, d + (d > 200 ? 0 : 0.36), X, 0, Z, kerb); big.box(w, 0.05, d, X, 0, Z, roadC) }
    for (let j = -n * 7; j <= n * 7; j++) { const s = j * (CELL / 7); if (Math.abs(((s + half) % CELL + CELL) % CELL) > 1.3 && Math.abs(((s + half) % CELL + CELL) % CELL - CELL) > 1.3) { big.box(0.08, 0.055, 0.8, x, 0, mid[1] + s, '#ffffff'); big.box(0.8, 0.055, 0.08, mid[0] + s, 0, z, '#ffffff') } }
    for (let j = -n; j <= n; j++) { const X = mid[0] + half + i * CELL, Z = mid[1] + half + j * CELL; for (const s of [-1, 1]) for (let q = -2; q <= 2; q++) { big.box(0.55, 0.056, 0.2, X + s * 1.4, 0, Z + q * 0.36, '#ffffff'); big.box(0.2, 0.056, 0.55, X + q * 0.36, 0, Z + s * 1.4, '#ffffff') } big.push(X, 0, Z).lamp(1.35, 1.35).pop() }
  }
  const cols = ['#ff5b4d', '#ffc531', '#3f7bff', '#ffffff', '#28b9a8', '#ff8a2b', '#8f7bff', '#ff7ab8']
  for (let i = -5; i <= 5; i++) { const c = (o) => cols[(i * 3 + o + 80) % 8]; lane('x', mid[1] + half + i * CELL, c(0), 1, 0.0); lane('x', mid[1] + half + i * CELL, c(5), -1, 0.0); lane('z', mid[0] + half + i * CELL, c(2), 1, 0.5); lane('z', mid[0] + half + i * CELL, c(7), -1, 0.5) }
  tiles.forEach(([, , ground, make], i) => { const [x, z] = at(400 + (i % 2) * 800, TOP + (Math.floor(i / 2) + 0.5) * ROW); big.box(CELL - ROAD - 0.36, 0.045, CELL - ROAD - 0.36, x, 0, z, ground); const o = make(); o.still.position.set(x, 0.045, z); scene.add(o.still); moves.push(o.move) })
  // parks between the plots; the quarter below each park's middle stays clear for the names
  for (let r = 0; r <= tiles.length / 2; r++) for (let c = 0; c < 3; c++) { const [x, z] = at(c * 800, TOP + r * ROW); big.push(x, 0, z); for (let q = 0; q < 30; q++) { const a = rnd() * 11 - 5.5, b = rnd() * 11 - 5.5, sx = a - b, sy = a + b; if (sy > -1.2 || Math.abs(sx) < 1.1) continue; const s = 0.62 + rnd() * 0.45; rnd() < 0.5 ? big.tree(a, b, s, ['#3f9e6a', '#58b06c', '#e98a6a'][Math.floor(rnd() * 3)]) : big.pine(a, b, s) } big.pop() }
} else {
  // the name, on two streets that run off both edges
  const cols = ['#ff6f52', '#ffc531', '#28b9a8', '#4a7dff', '#ff7ab8', '#8f7bff'], h = 4.7, d = 2.1, [za, s2, zb, s3, s1] = [0.1, 3.8, 7.6, 11.2, -3.6], width = (w) => new Kit().word(font, w, 0, 0, h, d, cols, 0.3)
  const street = (z, w = 2.5) => { big.box(260, 0.03, w + 0.4, 30, 0, z, kerb); big.box(260, 0.05, w, 30, 0, z, roadC); for (let i = -60; i <= 60; i++) big.box(0.8, 0.055, 0.08, 30 + i * 2, 0, z, '#ffffff') }
  street(s1); street(s2); street(s3); big.box(260, 0.04, s2 - s1 - 2.9, 30, 0, (s1 + s2) / 2, '#f3ecff'); big.box(260, 0.04, s3 - s2 - 2.9, 30, 0, (s2 + s3) / 2, '#ffe9d6')
  const place = (word, z, px, c) => { const w = width(word), x0 = px / (Math.SQRT1_2 * PX) + z - w / 2, k = new Kit(); k.word(font, word, x0, z, h, d, c, 0.3); scene.add(k.build()); return [x0, x0 + w] }
  const [n0, n1] = place('NILESH', za, 830, cols), [v0, v1] = place('VERMA', zb, 800, [cols[3], cols[0], cols[1], cols[5], cols[2]])
  for (let i = -30; i <= 40; i++) { const x = 30 + i * 2.4; i % 2 ? big.lamp(x, s2 - 1.75) : big.tree(x, s2 - 1.85, 0.62, i % 4 ? '#58b06c' : '#e98a6a'); i % 2 ? big.tree(x, s3 - 1.85, 0.62) : big.lamp(x, s3 - 1.75) }
  for (let i = 0; i < 330; i++) { const x = -20 + rnd() * 100, z = s1 - 2.4 - rnd() * 36, s = 0.75 + rnd() * 0.6; rnd() < 0.5 ? big.pine(x, z, s) : big.tree(x, z, s, ['#3f9e6a', '#58b06c', '#e98a6a'][i % 3]) }
  for (let i = 0; i < 260; i++) { const x = -10 + rnd() * 80, z = s3 + 2.4 + rnd() * 26, px = (x - z) * Math.SQRT1_2 * PX; if (px < 930) continue; const s = 0.7 + rnd() * 0.5; rnd() < 0.5 ? big.pine(x, z, s) : big.tree(x, z, s) }
  for (let i = -14; i < 40; i++) { const x = 6 + i * 2.7, wall = ['#fff1dc', '#ffffff', '#ffe0cf', '#dbe6ff'][(i + 16) % 4], c = cols[(i + 18) % 6]; if (x < n0 - 1.9 || x > n1 + 4.4) big.block(x, za, 2.0, 1.7 + rnd() * 2.8, 2.1, wall, { top: c }); if (x < v0 - 1.9 || x > v1 + 1.9) big.block(x, zb, 2.0, 1.5 + rnd() * 2.4, 2.1, wall, { top: c }) }
  const L = (z, c, dir, ph) => { const o = new Kit(); for (let i = -9; i <= 9; i++) o.car(i * 9, 0, dir > 0 ? 0 : Math.PI, c); const g = o.build(); scene.add(g); moves.push((t) => g.position.set(30 + dir * (t + ph) * 9, 0.06, z + dir * 0.6)) }
  L(s2, '#ffffff', 1, 0); L(s2, '#ff5b4d', -1, 0.3); L(s3, '#ffc531', 1, 0.6); L(s3, '#3f7bff', -1, 0.1); L(s1, '#28b9a8', 1, 0.4); L(s1, '#ff8a2b', -1, 0.8)
  // a crane sets a cloud in place on the name
  const cx = n1 + 2.2, cz = za, k = new Kit(); k.box(1.7, 0.4, 1.7, cx, 0, cz, '#39425e'); for (const p of [-0.3, 0.3]) for (const q of [-0.3, 0.3]) k.bar([cx + p, 0.4, cz + q], [cx + p, 9.8, cz + q], 0.065, '#ff8a2b'); for (let y = 0; y < 12; y++) { k.bar([cx - 0.3, 0.5 + y * 0.78, cz + 0.3], [cx + 0.3, 1.28 + y * 0.78, cz + 0.3], 0.042, '#ff8a2b'); k.bar([cx + 0.3, 0.5 + y * 0.78, cz + 0.3], [cx + 0.3, 1.28 + y * 0.78, cz - 0.3], 0.042, '#ff8a2b') } scene.add(k.build())
  const j = new Kit(); j.bar([3.2, 0, 0], [-11, 0, 0], 0.1, '#ff8a2b'); j.bar([2.8, 1.0, 0], [-10.6, 0.06, 0], 0.05, '#ff8a2b'); for (let i = 0; i < 15; i++) j.bar([2.6 - i * 0.88, 0.98 - i * 0.062, 0], [2.16 - i * 0.88, 0, 0], 0.036, '#ff8a2b'); j.box(1.1, 0.9, 0.9, 2.8, -0.9, 0, '#39425e'); j.box(0.95, 0.9, 0.95, 0, -0.9, 0.1, '#ffffff'); j.win(0.65, 0.36, 0.05, 0, -0.62, 0.6, true); const jib = j.build(); jib.position.set(cx, 10.2, cz); scene.add(jib)
  const c = new Kit(); c.cloud(0, 0, 0, 1.15, '#ffffff'); c.bar([0, 0.8, 0], [0, 3.55, 0], 0.035, '#39425e'); const cl = c.build(); scene.add(cl)
  moves.push((t) => { const s = Math.sin(t * Math.PI * 2); jib.rotation.y = 0.06 + 0.16 * s; const r = 8.4; cl.position.set(cx - r * Math.cos(jib.rotation.y), 6.6, cz + r * Math.sin(jib.rotation.y)); cl.rotation.y = 0.2 * s })
  const e = new Kit(); for (const [x, y, z, s] of [[n0 + 2.0, 6.2, za - 0.2, 0.85], [v1 - 2.2, 6.1, zb, 0.8]]) e.cloud(x, y, z, s); const eg = e.build(); scene.add(eg); moves.push((t) => { eg.position.y = 0.18 * Math.sin((t + 0.3) * Math.PI * 2) })
}
scene.add(big.build())

const lens = new Lens(W, Math.round(H)), out = document.createElement('canvas'), x = out.getContext('2d'); out.width = W; out.height = Math.round(H); lens.r.localClippingEnabled = true; document.body.append(out); await document.fonts.load('800 50px Archivo'); await document.fonts.load('600 26px Archivo')
const label = (t, sub, px, py, size, w = 780) => { x.textBaseline = 'alphabetic'; x.fillStyle = ink; x.fontStretch = 'expanded'; x.font = `800 ${size}px Archivo`; x.letterSpacing = `${-size * 0.02}px`; x.fillText(t, px, py, w); if (sub) { x.fontStretch = 'normal'; x.letterSpacing = '0px'; x.font = `600 ${size * 0.55}px Archivo`; x.fillText(sub, px, py + size * 0.74, w) } }
window.draw = (t, n) => {
  for (const m of moves) m(t); lens.shoot(scene, n, dark); x.drawImage(lens.r.domElement, 0, 0)
  if (kind === 'city') tiles.forEach(([a, b], i) => label(a, b, (i % 2) * 800 + 20, TOP + Math.floor(i / 2) * ROW + 48, 43)); else label('Cloud Solution Architect', 'Google Cloud, at Niveus Solutions', 44, H - 84, 60, 900)
}
window.save = async (name) => { const b = await new Promise((r) => out.toBlob(r, 'image/png')); await fetch('/save/' + name, { method: 'POST', body: b }) }
window.film = async (frames, n, tag) => { for (let i = 0; i < frames; i++) { draw(i / frames, n); await save(`${tag}-${String(i).padStart(3, '0')}.png`); document.title = `${i + 1}/${frames}` } document.title = 'done' }
window.ready = true
