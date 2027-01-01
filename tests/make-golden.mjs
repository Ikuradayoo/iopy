// Writes the reference data: node tests/make-golden.mjs   (add --verify to recompute and compare instead of writing)
import fs from 'node:fs';
import os from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';

const DIR = new URL('./golden/', import.meta.url);
const self = fileURLToPath(import.meta.url);

if (isMainThread) {
  const verify = process.argv.includes('--verify');
  const { cases } = await import('./cases.mjs');
  // the weakened cases need the load of "spec-run", so they share its job
  const weak = cases.filter(c => c.weakenBy), rest = cases.filter(c => !c.weakenBy);
  const cost = c => (c.motion ? 3 : c.raw.q ? 2 : 1);
  const jobs = rest.map(c => (c.id === 'spec-run' ? [c, ...weak] : [c])).sort((a, b) => b.reduce((t, c) => t + cost(c), 0) - a.reduce((t, c) => t + cost(c), 0));
  const t0 = performance.now(), done = new Map(), n = Math.min(jobs.length, Math.max(1, Math.floor(os.cpus().length / 2)));
  await Promise.all(Array.from({ length: n }, () => new Promise((ok, fail) => {
    const w = new Worker(self), next = () => { const j = jobs.shift(); j ? w.postMessage(j.map(c => c.id)) : w.terminate().then(ok); };
    w.on('message', list => { list.forEach(o => done.set(o.id, o)); next(); });
    w.on('error', fail);
    next();
  })));
  const list = cases.map(c => done.get(c.id));
  const bad = list.filter(o => !o.finite);
  if (bad.length) throw new Error('not finite: ' + bad.map(o => o.id));
  const entry = ({ bin, finite, ...o }) => ({ ...o, file: o.id + '.bin' });
  if (verify) {
    const old = JSON.parse(fs.readFileSync(new URL('manifest.json', DIR), 'utf8'));
    let diff = 0;
    for (const o of list) {
      const p = old.cases.find(c => c.id === o.id), file = fs.readFileSync(new URL(p.file, DIR));
      for (const k in o.arrays) if (o.arrays[k].sha256 !== p.arrays[k]?.sha256) { diff++; console.log('differs:', o.id, k); }
      if (Buffer.compare(file, Buffer.from(o.bin))) { diff++; console.log('file differs:', p.file); }
    }
    console.log(`${list.length} cases recomputed, ${diff} differences, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
    process.exit(diff ? 1 : 0);
  }
  fs.mkdirSync(DIR, { recursive: true });
  for (const o of list) fs.writeFileSync(new URL(o.id + '.bin', DIR), o.bin);
  const { SOURCE_SHA256 } = await import('./original-engine.mjs');
  const head = { source: 'archive/original/index.html', sourceSha256: SOURCE_SHA256, node: process.version, v8: process.versions.v8, units: 'cm, gf, s' };
  fs.writeFileSync(new URL('manifest.json', DIR), JSON.stringify(head).slice(0, -1) + ',"cases":[\n' + list.map(o => JSON.stringify(entry(o))).join(',\n') + '\n]}\n');
  const size = list.reduce((t, o) => t + o.bin.length, 0);
  console.log(`${list.length} cases, ${(size / 1e6).toFixed(1)} MB, ${n} workers, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
} else {
  const { cases } = await import('./cases.mjs');
  const o = await import('./original-engine.mjs');
  const g = o.engine, near = v => +v.toFixed(6), xyz = (a, i = 0) => [...a.slice(i * 3, i * 3 + 3)].map(near);

  const pack = (c, arrays, metrics) => {
    const info = {}, parts = [];
    let off = 0, finite = true;
    for (const [k, a] of Object.entries(arrays)) {
      const f = Float32Array.from(a);
      if (!a.every(Number.isFinite)) finite = false;
      info[k] = { offset: off, count: a.length, sha256: o.sha256(a) }; // the hash is taken from the unrounded values
      parts.push(Buffer.from(f.buffer));
      off += f.byteLength;
    }
    const { id, name, raw, motion, weakenBy } = c;
    return { id, name, motion, weakenBy, raw, metrics, arrays: info, bin: Buffer.concat(parts), finite };
  };

  const statics = (c, s) => {
    const [[a0], [a1, b1]] = s.S, n = g.notch, d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    const arrays = { rest: s.r.P, restZ: s.r.Z, g0: a0, g1: a1 };
    if (s.sides === 2) arrays.g1b = b1;
    Object.assign(arrays, { anchor: s.AN, strand: s.LW, wall: s.PB, depth: s.HS });
    const metrics = { tip0: xyz(a0), tip1: xyz(a1), move: near(d(a1, a0)), notch: near(d(a1, n)), fold: near(g.NIMF(a1)), dent: near(g.dent(a1)), hc: near(s.r.hc), bmiBody: near(g.bodyB()), b0: g.b0.map(near), bn: g.bn.map(near) };
    if (s.sides === 2) metrics.tip1b = xyz(b1);
    return { arrays, metrics };
  };

  parentPort.on('message', names => {
    const out = [];
    let run = null;
    g.WK = null;
    for (const id of names) {
      const c = cases.find(x => x.id === id);
      if (c.weakenBy) {
        g.WK = o.weaken(c.weakenBy === 'force' ? run.dy.f1 : run.dy.e1);
        g.SEW = run.SEW;
      }
      const s = o.solveStatic(c.raw), { arrays, metrics } = statics(c, s);
      if (c.weakenBy) Object.assign(arrays, { weak: g.WK, skinLoad: g.SEW });
      if (c.motion) {
        const m = o.solveMotion(s, c.motion), { dy } = m;
        run = m;
        const q = dy.tr.filter(x => x[0] >= dy.t0), pp = k => Math.max(...q.map(x => x[k])) - Math.min(...q.map(x => x[k])), sw = [1, 2, 3].map(pp);
        metrics.swing = [...sw, sw[0] + sw[1] + sw[2]].map(near);
        metrics.frames = dy.fr.length;
        metrics.damping = near(dy.c);
        Object.assign(arrays, { tipTrack: Float64Array.from(dy.tr.flat()), strandRest: dy.e0, strandStretch: dy.e1, strandForce: dy.f1, skinLoad: m.SEW });
        for (const k of [0, 9, 18, 27]) arrays['frame' + k] = Float64Array.from(dy.fr[k]);
      }
      out.push(pack(c, arrays, metrics));
    }
    parentPort.postMessage(out);
  });
}
