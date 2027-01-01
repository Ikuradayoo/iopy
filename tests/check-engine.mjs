// Recomputes the reference data with the engine of the page.
//   node tests/check-engine.mjs          JS version: every array must be equal bit by bit (same version of Node.js)
//   node tests/check-engine.mjs --rust   Rust version: points within 0.02 cm at rest, 0.05 cm in motion or tilted sideways
// (the two differ in the last digits from the start, and the rounds can enlarge that; tests/check-prepare.mjs is the strict one)
import fs from 'node:fs';
import crypto from 'node:crypto';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';

export const WASM = new URL('../engine-rust/target/wasm32-unknown-unknown/release/chest_engine.wasm', import.meta.url);
const man = JSON.parse(fs.readFileSync(new URL('./golden/manifest.json', import.meta.url), 'utf8'));
// A body tilted sideways gets 0.05 cm: where the two sides touch, the rounds are so sensitive that the JS version itself moves
// by 0.019 cm when the radius is changed by 1e-13 cm.
const limit = r => (r.points ? (/^frame/.test(r.name) || r.tilted ? 0.05 : 0.02) : r.name === 'tipTrack' ? 0.05 : Infinity);

if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const rust = process.argv.includes('--rust'), t0 = performance.now(), out = [];
  if (!rust && man.node !== process.version) console.log(`note: made with ${man.node}, this is ${process.version}; the last digits can differ`);
  // the weakened cases need the run at the standard shape, so they share its job
  const weak = man.cases.filter(c => c.weakenBy), rest = man.cases.filter(c => !c.weakenBy), cost = c => (c.motion ? 3 : c.raw.q ? 2 : 1) + (c.id === 'spec-run' ? 3 : 0);
  const jobs = rest.sort((a, b) => cost(b) - cost(a)).map(c => (c.id === 'spec-run' ? [c, ...weak] : [c]).map(x => x.id));
  await Promise.all(Array.from({ length: 8 }, () => new Promise((ok, fail) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { rust } }), next = () => { const j = jobs.shift(); j ? w.postMessage(j) : w.terminate().then(ok); };
    w.on('message', l => { out.push(...l); next(); });
    w.on('error', fail);
    next();
  })));
  const bad = out.filter(r => (rust ? !(r.max <= limit(r)) : !r.same)), top = out.filter(r => r.points).sort((a, b) => b.max - a.max)[0];
  bad.slice(0, 20).forEach(r => console.log('DIFFERS', r.id, r.name, r.max));
  console.log(`${rust ? 'Rust' : 'JS'}: ${new Set(out.map(r => r.id)).size} cases, ${out.length} arrays, ${out.filter(r => r.same).length} equal bit by bit, ${bad.length} ${rust ? 'over the limit' : 'different'}, largest distance ${top.max.toExponential(1)} cm (${top.id}), ${((performance.now() - t0) / 1000).toFixed(0)} s`);
  if (rust) for (const n of [...new Set(out.map(r => r.name))]) { const l = out.filter(r => r.name === n).sort((a, b) => b.max - a.max); console.log('  ' + n.padEnd(14), l.slice(0, 3).map(r => r.max.toExponential(1) + ' ' + r.id).join(', ')); }
  process.exit(bad.length ? 1 : 0);
} else if (workerData && 'rust' in workerData) {
  const e = workerData.rust ? (await import('../engine-rust/bridge.js')).createRust(fs.readFileSync(WASM)) : await import('../engine-js/engine.js');
  const { skinStretch } = await import('../common/motion.js');
  const fin = it => { let o; while (!(o = it.next()).done); return o.value; };
  parentPort.on('message', ids => {
    const out = []; let run = null;
    for (const id of ids) {
      const c = man.cases.find(x => x.id === id), bin = fs.readFileSync(new URL('./golden/' + c.file, import.meta.url)), got = {};
      const s = fin(e.solve({ raw: c.raw, load: c.weakenBy ? (c.weakenBy === 'force' ? run.f1 : run.e1) : null, stretch: c.weakenBy ? run.stretch : null }));
      Object.assign(got, { rest: s.rest.P, restZ: s.rest.Z, g0: s.S[0][0], g1: s.S[1][0], anchor: s.anchor, strand: s.strand, wall: s.wall, depth: s.depth });
      if (c.arrays.g1b) got.g1b = s.S[1][1];
      if (c.weakenBy) Object.assign(got, { weak: s.weakShare, skinLoad: run.stretch });
      if (c.motion) {
        // a run that is stopped halfway must not change the next one
        const other = e.motion({ kind: 'run', damping: 0.5 }); for (let i = 0; i < 20; i++) other.next();
        const m = fin(e.motion({ kind: c.motion, damping: 0.35 }));
        m.stretch = skinStretch(m.frames, s.S[0][0]).stretch; run = m;
        Object.assign(got, { tipTrack: Float64Array.from(m.track.flat()), strandRest: m.e0, strandStretch: m.e1, strandForce: m.f1, skinLoad: m.stretch });
        for (const k of [0, 9, 18, 27]) got['frame' + k] = Float64Array.from(m.frames[k]);
      }
      for (const name in c.arrays) {
        const o = c.arrays[name], a = got[name];
        if (!a || a.length !== o.count) { out.push({ id, name, same: false, max: Infinity }); continue; }
        const want = new Float32Array(bin.buffer.slice(bin.byteOffset + o.offset, bin.byteOffset + o.offset + o.count * 4));
        let max = 0; for (let i = 0; i < want.length; i++) { const d = Math.abs(a[i] - want[i]); if (!(d <= max)) max = d; }
        out.push({ id, name, max, tilted: c.raw.q !== 0, points: /^(g|rest$|frame)/.test(name), same: crypto.createHash('sha256').update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)).digest('hex') === o.sha256 });
      }
    }
    parentPort.postMessage(out);
  });
}
