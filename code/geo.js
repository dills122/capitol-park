// Small building blocks: everything in the square is made of these, in metres.
import * as T from 'three'
export const lin = (h) => { const c = new T.Color(h); return [c.r, c.g, c.b] }
export const V = (x, y, z) => [x, y, z]
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const len = (a) => Math.hypot(...a)
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
export const rnd = (...k) => { let h = 2166136261; for (const s of k.join('|')) h = Math.imul(h ^ s.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
export const pick = (a, r) => a[Math.min(a.length - 1, Math.floor(r * a.length))]
export const mixc = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
export const shade = (c, k) => (typeof c === 'string' ? lin(c) : c).map((v) => v * k)
const C = (c) => (typeof c === 'string' ? lin(c) : c)
// aux: brush direction (0 along, 1 up, 2 any), glow, kind, seed
export class Geo {
  constructor() { this.parts = []; this.p = []; this.n = []; this.c = []; this.a = []; this.l = []; this.i = []; this.k = 0 }
  v(p, n, c, a, l) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); this.a.push(a[0], a[1], a[2], a[3] ?? 0); this.l.push(l[0], l[1], l[2], l[3]); return this.k++ }
  quad(a, b, c, d, n, col, aux = [2, 0, 0, 0], L) { col = C(col); L ??= [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; const i = this.v(a, n, col, aux, L[0]); this.v(b, n, col, aux, L[1]); this.v(c, n, col, aux, L[2]); this.v(d, n, col, aux, L[3]); this.i.push(i, i + 1, i + 2, i, i + 2, i + 3) }
  // a box in a frame: o origin, t along, y up, n outward
  box(F, u0, u1, y0, y1, w0, w1, col, aux = [0, 0, 0, 0], skip = '') { col = C(col); const P = (u, y, w) => [F.o[0] + F.t[0] * u + F.n[0] * w, F.o[1] + y, F.o[2] + F.t[2] * u + F.n[2] * w], nt = [-F.t[0], 0, -F.t[2]], nn = [-F.n[0], 0, -F.n[2]]
    if (!skip.includes('f')) this.quad(P(u0, y0, w1), P(u1, y0, w1), P(u1, y1, w1), P(u0, y1, w1), F.n, col, aux); if (!skip.includes('b')) this.quad(P(u1, y0, w0), P(u0, y0, w0), P(u0, y1, w0), P(u1, y1, w0), nn, col, aux)
    if (!skip.includes('t')) this.quad(P(u0, y1, w1), P(u1, y1, w1), P(u1, y1, w0), P(u0, y1, w0), [0, 1, 0], col, aux); if (!skip.includes('d')) this.quad(P(u0, y0, w0), P(u1, y0, w0), P(u1, y0, w1), P(u0, y0, w1), [0, -1, 0], col, aux)
    if (!skip.includes('s')) { this.quad(P(u0, y0, w0), P(u0, y0, w1), P(u0, y1, w1), P(u0, y1, w0), nt, col, aux); this.quad(P(u1, y0, w1), P(u1, y0, w0), P(u1, y1, w0), P(u1, y1, w1), F.t, col, aux) } }
  tube(a, b, r0, r1, col, seg = 7, aux = [1, 0, 0, 0], cap = true, flat = 1) { col = C(col); const d = norm(sub(b, a)), s = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], x = norm(cross(d, s)), y = cross(d, x), R = []
    for (let i = 0; i < seg; i++) { const an = i / seg * Math.PI * 2, n = norm(add([x[0] * Math.cos(an), x[1] * Math.cos(an), x[2] * Math.cos(an)], y, Math.sin(an) * flat)); R.push([this.v(add(add(a, x, Math.cos(an) * r0), y, Math.sin(an) * r0 * flat), n, col, aux, [0, 0, 0, 0]), this.v(add(add(b, x, Math.cos(an) * r1), y, Math.sin(an) * r1 * flat), n, col, aux, [0, 0, 0, 0])]) }
    for (let i = 0; i < seg; i++) { const q = R[i], w = R[(i + 1) % seg]; this.i.push(q[0], w[0], w[1], q[0], w[1], q[1]) } if (cap) for (const [e, k, s] of [[a, 0, -1], [b, 1, 1]]) { const c = this.v(e, [d[0] * s, d[1] * s, d[2] * s], col, aux, [0, 0, 0, 0]); for (let i = 0; i < seg; i++) this.i.push(c, R[i][k], R[(i + 1) % seg][k]) } }
  ball(o, r, col, aux = [2, 0, 0, 0], N = 8, M = 5) { col = C(col); r = Array.isArray(r) ? r : [r, r, r]; const g = []; for (let j = 0; j <= M; j++) { const row = [], t = j / M * Math.PI; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, d = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)]; row.push(this.v([o[0] + d[0] * r[0], o[1] + d[1] * r[1], o[2] + d[2] * r[2]], norm([d[0] / r[0], d[1] / r[1], d[2] / r[2]]), col, aux, [0, 0, 0, 0])) } g.push(row) } for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const q = (i + 1) % N; this.i.push(g[j][i], g[j][q], g[j + 1][q], g[j][i], g[j + 1][q], g[j + 1][i]) } }
  poly(pts, y, col, aux = [2, 0, 0, 0]) { col = C(col); const s = pts.map((p) => new T.Vector2(p[0], p[1])), f = T.ShapeUtils.triangulateShape(s, []), b = pts.map((p) => this.v([p[0], y, -p[1]], [0, 1, 0], col, aux, [0, 0, 0, 0])); for (const [a, c, d] of f) this.i.push(b[a], b[c], b[d]) }
  // from here on, triangles belong to this thing
  tag(name) { this.parts.push([name, this.i.length]) }
  mesh(mat) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('col', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('aux', new T.Float32BufferAttribute(this.a, 4)); g.setAttribute('loc', new T.Float32BufferAttribute(this.l, 4)); g.setIndex(this.k > 65535 ? new T.Uint32BufferAttribute(this.i, 1) : new T.Uint16BufferAttribute(this.i, 1)); const m = new T.Mesh(g, mat); m.frustumCulled = false; return m }
}
// a frame standing on the ground at map point (x, y), facing map bearing dir (radians, 0 = east, anticlockwise)
export const stand = (x, y, dir, h = 0) => { const n = [Math.cos(dir), 0, -Math.sin(dir)]; return { o: [x, h, -y], n, t: cross([0, 1, 0], n) } }
export const at = (F, u, y, w) => [F.o[0] + F.t[0] * u + F.n[0] * w, F.o[1] + y, F.o[2] + F.t[2] * u + F.n[2] * w]
export const area = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1] } return s / 2 }
export const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c } return c }
