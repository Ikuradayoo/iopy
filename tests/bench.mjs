// Time of the calculations, JS against Rust, one after another: node tests/bench.mjs
import fs from 'node:fs';
import { createRust } from '../engine-rust/bridge.js';
import * as js from '../engine-js/engine.js';
import { cases } from './cases.mjs';
import { WASM } from './check-engine.mjs';
const rust = createRust(fs.readFileSync(WASM)), raw = id => cases.find(c => c.id === id).raw;
const fin = g => { const t = performance.now(); let o; while (!(o = g.next()).done); return performance.now() - t; };
const row = (name, f) => { const a = f(js), r = Math.min(f(rust), f(rust)); console.log(name.padEnd(12), 'JS', (a / 1000).toFixed(2), 's | Rust', (r / 1000).toFixed(2), 's |', (a / r).toFixed(1) + 'x'); };
fin(rust.solve({ raw: raw('spec-standard') }));
row('standing', e => fin(e.solve({ raw: raw('spec-standard') })));
row('walking', e => fin(e.motion({ kind: 'walk', damping: 0.35 })));
row('running', e => fin(e.motion({ kind: 'run', damping: 0.35 })));
row('on the side', e => fin(e.solve({ raw: raw('spec-side') })));
