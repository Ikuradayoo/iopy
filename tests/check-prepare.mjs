// Compares everything the Rust engine prepares before the rounds with the values of the JS engine, for all reference cases.
// The limit is tight on purpose: a copying mistake can hide below the limit for finished shapes.   node tests/check-prepare.mjs
import fs from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { createRust } from '../engine-rust/bridge.js';
import { WASM } from './check-engine.mjs';
import * as js from '../engine-js/engine.js';

const ORDER = ['P', 'R0', 'pb', 'AN', 'kt', 'aw', 'TAX', 'mk', 'kq', 'dg', 'vs', 'lw', 'LA0', 'L', 'w', 'RA', 'tA', 'tB', 'tC', 'tP'];
const man = JSON.parse(fs.readFileSync(new URL('./golden/manifest.json', import.meta.url), 'utf8')), LIMIT = 1e-8;
if (isMainThread) {
  const n = 6, all = (await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { k, n } }); w.on('message', ok); w.on('error', no); })))).flat();
  const bad = all.filter(r => !(r.d <= LIMIT));
  for (const name of [...ORDER, 'scalars', 'left']) { const v = all.filter(r => r.name === name).sort((a, b) => b.d - a.d)[0]; if (v) console.log(name.padEnd(8), 'largest relative difference', v.d.toExponential(1), v.id, v.at ?? ''); }
  console.log(`${new Set(all.map(r => r.id)).size} cases, ${all.length} arrays, ${bad.length} over ${LIMIT}`);
  process.exit(bad.length ? 1 : 0);
} else {
  const rust = createRust(fs.readFileSync(WASM)), out = [];
  for (const c of man.cases.filter((_, i) => i % workerData.n === workerData.k)) {
    // any load will do here: the one of the stored run
    const from = man.cases.find(x => x.id === 'spec-run'), bin = fs.readFileSync(new URL('./golden/' + from.file, import.meta.url)), arr = k => Float64Array.from(new Float32Array(bin.buffer.slice(bin.byteOffset + from.arrays[k].offset, bin.byteOffset + from.arrays[k].offset + from.arrays[k].count * 4)));
    const load = c.weakenBy ? arr('strandStretch') : null, stretch = c.weakenBy ? arr('skinLoad') : null;
    rust.prepare({ raw: c.raw, load, stretch }); rust.x.begin(0);
    let seen = null;
    js.setIteration(function* (arrays, scalars) { if (!seen) seen = { arrays: Object.fromEntries(ORDER.map(k => [k, arrays[k].slice()])), scalars }; });
    js.solve({ raw: c.raw, load, stretch }).next();
    const cmp = (name, a, b) => { let d = a.length === b.length ? 0 : Infinity, at = 0, top = 1e-9; for (const v of a) top = Math.max(top, Math.abs(v)); for (let i = 0; i < a.length; i++) { const e = Math.abs(a[i] - b[i]) / top; if (!(e <= d)) { d = e; at = i; } } out.push({ id: c.id, name, d, at }); };
    if (!seen) { const g = js.solve({ raw: c.raw, load, stretch }); while (!seen && !g.next().done); }
    ORDER.forEach((k, id) => cmp(k, seen.arrays[k], rust.at(id)));
    cmp('scalars', seen.scalars, rust.at(20).slice(0, seen.scalars.length));
  }
  parentPort.postMessage(out);
}
