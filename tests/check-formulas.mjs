// Calculates the springs, strengths and lengths a second time from the formulas as SPEC.md states them, and compares them with
// the values inside the engine, so that the document and the program cannot drift apart.   node tests/check-formulas.mjs
import * as js from '../engine-js/engine.js';
import { T, E, NN, FR, NB, M, JM, nd, wa } from '../common/grid.js';
import { cases } from './cases.mjs';

const at = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]], sub = (a, b) => a.map((v, c) => v - b[c]), dot = (a, b) => a.reduce((s, v, c) => s + v * b[c], 0), len = a => Math.hypot(...a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = ['spec-standard', 'spec-X100', 'spec-0.9L', 'spec-2.5L', 'preset-07', 'mixed-03', 'mixed-07', 'mixed-12'];
let bad = 0; const worst = {};
for (const id of pick) {
  const o = { ...cases.find(c => c.id === id).raw, h: 1 }; // h 1: the weight of the upper side is not visible from outside
  let q; js.setIteration(function* (a, s) { q ??= { ...a, s }; }); const run = js.solve({ raw: o }); let r; while (!(r = run.next()).done); const { rest, depth: hs, k: f } = r.value, P0 = rest.P, Z = rest.Z;
  const same = (name, mine, its) => { let d = 0, top = 1e-12; for (let i = 0; i < mine.length; i++) { top = Math.max(top, Math.abs(its[i])); d = Math.max(d, Math.abs(mine[i] - its[i])); } d /= top; if (!(d <= 1e-9)) { bad++; console.log('DIFFERS', id, name, d.toExponential(1)); } worst[name] = Math.max(worst[name] ?? 0, d); };
  const range = (n, g) => Array.from({ length: n }, (_, i) => g(i)), dir = i => wa(nd[i][1]), a = o.r, V = o.v;
  const ks = 0.4 * o.e, GT = 1.5, FI = Math.max(0.01, o.N / 100), HK = 4, UA = o.L / 100, UL = 5, hc = rest.hc, tri = T.map(t => { const [A, B, C] = t.map(i => at(P0, i)), u = sub(B, A), v = sub(C, A); return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; });
  const aw = new Float64Array(NN); T.forEach((t, n) => t.forEach(i => { aw[i] += tri[n] / 3; })); same('aw 受け持ち面積', aw, q.aw);
  same('hc', [Math.PI * hc * (3 * a * a + hc * hc) / 6], [V]);
  // 1, 2: springs of the filling and the gland
  const kc = ks * 5.25 / hc / (1 + (hc / 5) ** 3), sv = range(FR, i => aw[i] * hs[i]).reduce((x, y) => x + y), vs = range(FR, i => aw[i] * hs[i] * V / sv); same('vs 受け持ち体積', vs, q.vs);
  const gf = o.A / 100, gk = o.K, gw = o.R / 100, GMX = o.X / 100, cm = 1 - GMX, ax = a / Math.sqrt(o.u), az = a * Math.sqrt(o.u), xi = (gk - 1) / (gk + 2), F = gf * GMX, hm = (1 + 2 * xi * F) / (1 - xi * F) - 1, Hg = 3 * gf * V / (Math.PI * gw ** 2 * a ** 2);
  const g = range(FR, i => { const x = sub(at(P0, i), f.BO3), Q = Math.hypot(dot(x, f.E1) / ax - o.C / 100, dot(x, f.E2) / az - o.B / 100 - f.gvS) / gw, G = clamp((1.15 - Q) / 0.3, 0, 1), cone = 1 - (Math.sqrt(Q * Q + 0.04) - 0.2) / 0.8198, kb = FI * 2 * ks * GT * vs[i] / hs[i] ** 2, kq = gf > 0 ? (gk - 1) * kb * G * cm : 0, kg = gf > 0 ? kq + hm * kb * (1 - G * cm) : 0, Dg = gf > 0 ? Math.max(0, 1 + Hg * cone - hs[i]) * 11 * G / (1 + 11 * G) * (cm + GMX * 0.9) : 0; return { kb, kq, kg, d: Dg * (kb + kg) }; });
  same('kq 乳腺のばね', g.map(x => x.kq), q.kq); same('d 乳腺が押す力', g.map(x => x.d), q.dg);
  const upa = i => { const c = Math.cos(dir(i)), d = Z[i] - Z[FR + (i - NB) % JM]; return 1 - 0.97 * UA * Math.min(1, 1.4 * Math.max(0, c)) * Math.exp(-((d / UL) ** 4)); };
  same('kt 土台ばね', range(NN, i => kc * aw[i] + (i < FR ? g[i].kb + g[i].kg : i >= NB ? upa(i) * aw[i] / (1 / HK + q.TAX[i] / (2 * ks * GT)) : 0)), q.kt);
  // 3: strands
  const lw = range(FR, i => { const p = nd[i][0] / M, w = dir(i); return Math.exp(o.T * (2 * p ** 0.6 - 1) + p * (o.U * Math.cos(w) + o.W * Math.sin(w))); }), mean = lw.reduce((s, v, i) => s + v * aw[i], 0) / range(FR, i => aw[i]).reduce((x, y) => x + y); same('lw 靭帯の分布', lw.map(v => v / mean), q.lw);
  same('LA0 靭帯の長さ', range(FR, i => Math.max(0.8, len(sub(at(P0, i), at(q.AN, i)))) * (1 - o.S / 100)), q.LA0); same('KL・GL', [1.7 * o.G, 5], [q.s[3], q.s[4]]);
  // 4: skin
  const Ae = E.map(([, , p, s]) => tri[p] + (s === undefined ? 0 : tri[s])), l0 = E.map(([i, j]) => len(sub(at(P0, i), at(P0, j)))), AW = E.map(([i, j]) => { const z = (Z[i] + Z[j]) / 2; return z < o.w - 0.01 ? 1 : z < o.w + 0.01 ? 0.5 : 0; }); same('w 皮膚の硬さ', E.map((_, e) => 0.4 * o.J * ks * 0.395 * 150 * Ae[e] / Math.max(0.03, l0[e]) * (1 + (o.n - 1) * AW[e])), q.w);
  // 6: rim
  same('RA 付け根の縁', range(JM, j => { const A = at(q.R0, FR + (j + 1) % JM), B = at(q.R0, FR + (j + JM - 1) % JM), rl = len(sub(A, B)) / 2, w = dir(FR + j), c = Math.cos(w), s = Math.sin(w); return o.j > 0 ? rl / (0.052 * o.j) * (c * c * (c > 0 ? 0.2 * (1 - 0.9 * UA) : 1) + s * s * (s > 0 ? 0.5 : 1)) : 1e4; }), q.RA);
}
for (const n in worst) console.log(n.padEnd(16), 'largest relative difference', worst[n].toExponential(1)); console.log(bad ? bad + ' differ' : `all formulas agree for ${pick.length} shapes`); process.exit(bad ? 1 : 0);
