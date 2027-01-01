// The inputs of the reference data. Values are the ones a browser really uses (snapped to the slider steps).
import { sliders, snap, ids, VL } from './original-engine.mjs';

// D0 in the page: what a preset button resets before applying its own values
const D0 = { r: 7, u: 1.08, d: 16, A: 35, B: -7, C: -23, T: 1.7, U: 1.3, W: -0.9, K: 12, G: 1, S: 40, N: 80, e: 1, x: 0, b: 25, f: 163, P: 0, R: 65, X: 0 };
const input = ({ V = 500, ...o } = {}) => {
  const raw = {};
  for (const i of ids) raw[i] = i === 'v' ? V : snap(i, i in o ? o[i] : i in D0 ? D0[i] : sliders[i].value);
  return raw;
};

const PRESETS = {
  '平均': { V: 500 },
  '下がり気味': { V: 450, r: 6.9, u: 1.15, d: 15.5, A: 35, B: -14, C: -21, T: 1.1, U: 1.9, W: -1.6 },
  '小さめで平たい': { V: 325, r: 6.3, u: 1.03, d: 15, A: 34, B: 4, C: -19, T: 1.3, U: 2.7, W: 2.1 },
  '上向き': { V: 475, r: 6.9, u: 1.07, d: 16.5, A: 35, B: -18, C: -22, T: 1.4, U: -1, W: -1.9 },
  '大きめで内寄り': { V: 725, r: 7.9, u: 1.06, d: 16.5, A: 35, B: 0, C: -30, T: 3.1, U: 1.6, W: -2.1 },
  '皿型': { V: 200, r: 6.3, u: 1, d: 15, A: 15 },
  'おわん型': { V: 300, r: 6, u: 1, d: 15, A: 15, T: 1.5, U: 1 },
  '半球型': { V: 350, r: 5.3, u: 1, d: 15, A: 0, U: 2, T: 0, G: 2 },
  '円錐型': { V: 350, r: 5.8, u: 1, d: 15, A: 50, K: 16, U: 2 },
  '三角型': { V: 300, r: 6.2, u: 1.05, d: 15, A: 50, K: 16 },
  '釣鐘型': { V: 450, r: 5.5, u: 1, d: 15, A: 20, G: 0.2, x: 0 },
  '離れ型': { V: 350, r: 6.3, u: 1, d: 18, C: 20, W: 2, K: 8 },
  '下垂型': { V: 500, r: 5.7, u: 0.9, d: 15, A: 15, G: 0, x: 15 },
};

const cases = [];
const add = (id, name, o, extra = {}) => cases.push({ id, name, raw: input(o), ...extra });

// the seven static examples and the two motions of the specification
add('spec-standard', '標準', {});
add('spec-G0', '靭帯なし (G 0)', { G: 0 });
add('spec-X100', '混ざり方 (X 100)', { X: 100 });
add('spec-0.9L', 'ボタン「0.9 L」', { V: 900, r: 7.4, u: 0.95, d: 16.5, b: 27, f: 162, G: 0.1, P: 20, A: 27, x: 0 });
add('spec-2.5L', 'ボタン「手術例の平均」', { V: 2500, r: 7.7, u: 0.83, G: 0, A: 15, x: 0, b: 26.5 });
add('spec-supine', '仰向け (p -90)', { p: -90 });
add('spec-side', '横向き (q 90)', { q: 90 });
add('spec-walk', '標準で歩く', {}, { motion: 'walk' });
add('spec-run', '標準で走る', {}, { motion: 'run' });

Object.entries(PRESETS).forEach(([name, o], k) => add('preset-' + String(k + 1).padStart(2, '0'), name, o));

add('motion-wide-run', '離れ型で走る', PRESETS['離れ型'], { motion: 'run' });
add('motion-hunched-walk', '猫背で歩く', { m: 25 }, { motion: 'walk' });

// strands weakened by the load of running at the standard shape; the same run also gives the skin stretch by load
add('weak-stretch', '伸びの大きい靭帯を50%弱らせる', { E: 50 }, { weakenBy: 'stretch' });
add('weak-force', '力の大きい靭帯を80%弱らせる', { E: 80 }, { weakenBy: 'force' });
add('weak-skin', '皮膚の伸び（負荷順）40%', { O: 40 }, { weakenBy: 'stretch' });

// mixed conditions: a fixed random sequence, so the list is always the same
const RANGE = {
  A: [0, 65], K: [1, 30], B: [-35, 35], C: [-45, 40], G: [0, 4], S: [-30, 75], T: [-1.5, 3.2], U: [-1.5, 3], W: [-2.5, 2.5], N: [30, 100],
  x: [0, 30], j: [0, 4], u: [0.7, 1.3], b: [17, 42], f: [145, 185], m: [-10, 40], D: [-60, 120], Q: [0, 200], F: [0, 3], I: [-2, 4],
  P: [-10, 25], R: [50, 90], X: [0, 100], J: [0.4, 3], L: [0, 100], M: [0, 40], n: [0.5, 8], w: [0.8, 3.5], e: [0.5, 2.5], h: [0.5, 3], l: [0, 40], d: [14, 20], k: [-4, 16],
};
let seed = 20270101;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const TILT = [{ p: 45 }, { p: 90 }, { q: 45 }, { q: -90 }, { p: 180 }, { p: -45, q: 30 }];
for (let k = 0; k < 20; k++) {
  const o = {}, vs = VL.filter(v => v >= 150 && v <= 2000);
  o.V = vs[Math.floor(rnd() * vs.length)];
  o.r = 7 * (o.V / 500) ** 0.143 * (0.92 + 0.16 * rnd());
  for (const i in RANGE) { const t = rnd(), use = rnd() < 0.5; if (use) o[i] = RANGE[i][0] + t * (RANGE[i][1] - RANGE[i][0]); }
  if (k >= 14) Object.assign(o, TILT[k - 14]);
  add('mixed-' + String(k + 1).padStart(2, '0'), '混ぜた条件 ' + (k + 1), o);
}

export { cases, PRESETS };
