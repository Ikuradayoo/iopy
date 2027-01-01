// Paste into the console of archive/original/index.html (served from the repository root), or load it there as a script:
//   checkPage(part, parts) recomputes the reference cases with the untouched page and compares every point.
// A browser and Node.js differ in the last digit of sin/pow, and the iteration can enlarge that, so the limit is a distance.
globalThis.checkPage = async (part = 0, parts = 1) => {
  const R = (globalThis.pageCheck = { done: 0, total: 0, arrays: 0, max: {}, over: [], finished: false });
  const root = '/tests/golden/', man = await (await fetch(root + 'manifest.json')).json();
  const weak = man.cases.filter(c => c.weakenBy), rest = man.cases.filter(c => !c.weakenBy && c.id !== 'spec-run'), run = man.cases.find(c => c.id === 'spec-run');
  const list = rest.filter((c, i) => i % parts === part);
  if (part === 0) list.unshift(run, ...weak);
  R.total = list.length;
  const until = async f => { while (!f()) await new Promise(r => setTimeout(r, 40)); };
  const LIMIT = { rest: 0.02, restZ: 0.02, g0: 0.02, g1: 0.02, g1b: 0.02, tipTrack: 0.05 }; // cm; the others are ratios and are only reported
  const same = async (c, name, a) => {
    R.arrays++;
    const o = c.arrays[name], b = new Float32Array(await (await fetch(root + c.file)).arrayBuffer(), o.offset, o.count);
    let m = 0; for (let i = 0; i < b.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
    if (a.length !== o.count) m = Infinity;
    if (!(R.max[name]?.[1] >= m)) R.max[name] = [c.id, m];
    if (!(m <= (LIMIT[name] ?? Infinity)) || m === Infinity) R.over.push([c.id, name, m]);
  };
  for (const c of list) {
    if (c.weakenBy) { WB = c.weakenBy === 'force' ? 1 : 0; useW(); }
    clr(); Object.assign(OV, c.raw); LV0 = c.raw.v; calc();
    await until(() => SDONE);
    await same(c, 'rest', RST.P); await same(c, 'restZ', RST.Z); await same(c, 'g0', S[0][0]); await same(c, 'g1', S[1][0]);
    if (c.arrays.g1b) await same(c, 'g1b', S[1][1]);
    if (c.weakenBy) { await same(c, 'weak', WK); await same(c, 'skinLoad', SEW); }
    if (c.motion) {
      startEx(c.motion); await until(() => EX && EX.dy.ok);
      const d = EX.dy; await same(c, 'strandStretch', d.e1); await same(c, 'strandForce', d.f1); await same(c, 'tipTrack', Float64Array.from(d.tr.flat()));
      await same(c, 'skinLoad', SEW); endEx();
    }
    R.done++;
  }
  R.finished = true;
  return R;
};
