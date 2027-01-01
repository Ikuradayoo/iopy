// Moves the simple controls to both ends for every preset, one by one and several at once, and checks that the shape can be
// calculated, does not fold, and changes in the direction the label says.   node tests/check-knobs.mjs
import fs from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { createRust } from '../engine-rust/bridge.js';
import { KNOBS, applyKnobs } from '../common/knobs.js';
import { FR, M, H, st } from '../common/grid.js';
import { dent } from '../common/measure.js';
import { WASM } from './check-engine.mjs';

const read = p => JSON.parse(fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8')), params = read('params.json'), presets = read('presets.json');
const names = presets.groups.flatMap(g => g.items), start = p => ({ ...Object.fromEntries(params.items.map(i => [i.id, i.default])), ...presets.base, ...p.values });
const ids = KNOBS.map(k => k.id), jobs = [];
for (const p of names) {
  jobs.push({ p, k: {} });
  for (const i of ids) for (const v of [-1, 1]) jobs.push({ p, k: { [i]: v } });
  // eight combinations in which every pair of knobs meets with all signs, the sixth knob changing along
  for (let n = 0; n < 8; n++) { const s = b => (n >> b & 1 ? 1 : -1), v = [s(0), s(1), s(2), s(0) * s(1), s(0) * s(2), s(1) * s(2)]; jobs.push({ p, k: Object.fromEntries(ids.map((i, q) => [i, v[q]])) }); }
}
if (isMainThread) {
  const n = 8, t0 = performance.now(), all = (await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { k, n } }); w.on('message', ok); w.on('error', no); })))).flat();
  const key = { size: 'out', spread: 'apart', soft: 'move', lift: 'height', top: 'upper', point: 'out' }; let bad = 0;
  const find = (name, k) => all.find(r => r.name === name && JSON.stringify(r.k) === JSON.stringify(k));
  for (const i of ids) { const v = names.map(p => [find(p.name, { [i]: -1 })[key[i]], find(p.name, {})[key[i]], find(p.name, { [i]: 1 })[key[i]], p.name]), wrong = v.filter(([a, b, c]) => !(a <= b + 1e-3 && b <= c + 1e-3 && a < c)); bad += wrong.length; console.log(i.padEnd(7), 'average shape', v[0].slice(0, 3).map(x => x.toFixed(1)).join(' -> '), 'cm | wrong direction:', wrong.map(w => w[3] + ' ' + w.slice(0, 3).map(x => x.toFixed(2)).join('/')).join(', ') || 'none'); }
  const fail = all.filter(r => !r.finite), deep = all.filter(r => r.dent >= 1), shallow = all.filter(r => r.dent > 0.5 && r.dent < 1); bad += fail.length + deep.length;
  const show = l => l.slice(0, 8).map(r => `${r.name} ${JSON.stringify(r.k)} ${r.dent.toFixed(2)} cm`).join('; ') || '-';
  console.log(`${all.length} shapes: ${fail.length} not calculable, ${deep.length} deep folds (${show(deep)}), ${shallow.length} shallow dents (${show(shallow)}), ${((performance.now() - t0) / 1000).toFixed(0)} s`);
  process.exit(bad ? 1 : 0);
} else if (workerData?.n && 'k' in workerData) {
  const rust = createRust(fs.readFileSync(WASM)), out = [];
  jobs.forEach(({ p, k }, j) => {
    if (j % workerData.n !== workerData.k) return;
    let o; const g = rust.solve({ raw: applyKnobs(start(p), k, params.items) }); while (!(o = g.next()).done);
    const { S: [[a], [q]], k: f, finite } = o.value, h = i => (q[i * 3] - f.b0[0]) * f.bn[0] + (q[i * 3 + 1] - f.b0[1]) * f.bn[1] + (q[i * 3 + 2] - f.b0[2]) * f.bn[2];
    // upper: mean distance of the upper line from the straight line between tip and rim
    const t = [q[1], q[2]], u = [q[st[M] * 3 + 1], q[st[M] * 3 + 2]], l = H(t[0] - u[0], t[1] - u[1]); let upper = 0; for (let r = 1; r < M; r++) { const i = st[r] * 3; upper += ((u[1] - t[1]) * (q[i + 1] - t[0]) - (u[0] - t[0]) * (q[i + 2] - t[1])) / l / (M - 1); }
    out.push({ name: p.name, k, finite, dent: dent(q), out: h(0), apart: 2 * q[0], move: H(q[0] - a[0], q[1] - a[1], q[2] - a[2]), height: q[2], upper });
  });
  parentPort.postMessage(out);
}
