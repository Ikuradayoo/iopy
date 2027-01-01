// Runs the calculation part of the original JS page (archive/original/index.html) without changing a single line of it.
// Only whole lines are taken from the page; the DOM is replaced by the 39 input values.
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';

export const SOURCE = new URL('../archive/original/index.html', import.meta.url);
export const SOURCE_SHA256 = '6e3d6e1833af6f12e40cd183b461f67e1b942be03612ae6ddd030d8c44b44164';

const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const buf = fs.readFileSync(SOURCE);
if (sha(buf) !== SOURCE_SHA256) throw new Error('archive/original/index.html is not the expected version');
const html = buf.toString('utf8');
const lines = html.split('\n');

// The value a browser really uses for <input type=range>: nearest step from min, ties go up.
const dec = s => (String(s).split('.')[1] || '').length;
export const sliders = {};
for (const m of html.matchAll(/<input id="(\w+)" type="range" min="([^"]+)" max="([^"]+)" step="([^"]+)" value="([^"]+)"/g)) {
  const [, id, min, max, step, value] = m;
  sliders[id] = { min: +min, max: +max, step: +step, value: +value, digits: Math.max(dec(min), dec(step)) };
}
export function snap(id, x) {
  const s = sliders[id], top = Math.floor((s.max - s.min) / s.step + 1e-9);
  const k = Math.max(0, Math.min(top, Math.floor((x - s.min) / s.step + 0.5 + 1e-9)));
  return +(s.min + k * s.step).toFixed(s.digits);
}

const one = prefix => {
  const hit = lines.filter(l => l.startsWith(prefix));
  if (hit.length !== 1) throw new Error(`expected one line starting with "${prefix}", found ${hit.length}`);
  return hit[0];
};
const first = lines.indexOf('<script>') + 1;
const last = lines.findIndex(l => l.startsWith('let sg=1;'));
const r0 = lines.findIndex(l => l.startsWith('function ready(){'));
const sew = lines.slice(r0, r0 + 4);
if (!sew[3].includes('SEW=eM.map')) throw new Error('ready() moved');

const code = [
  ...lines.slice(first, last + 1),
  one('let body,cap;function mkBody()'),
  one('const dent='),
  one('let PS=null,BOB=0'),
  one('const VL='),
  one('const VT='),
  one('let job=0;const I0='),
  one('const NIMF='),
  one('function setp()'),
  one('const DM0='),
  // first four lines of ready(): the skin stretch by load. Closed here, before the page starts to touch the screen.
  sew.join('\n').replace('function ready(){', 'function readyHead(dy){') + '\n}',
  `globalThis.__engine = {
    OV, VL, ids, I0, I1, E, NN, FR, NB, M, JM, NE, st,
    setp, rest, sim, pair, mkDy, DMC, mkW, NIMF, dent, bodyB, frontZ, readyHead, H,
    get ph() { return ph; }, get th() { return th; }, get b0() { return b0; }, get bn() { return bn; },
    get notch() { return [0, frontZ(0, NZ * LS), NZ * LS]; },
    get AN() { return ANG; }, get LW() { return LWG; }, get PB() { return PBG; }, get HS() { return HSG; },
    get SEW() { return SEW; }, set SEW(v) { SEW = v; }, get WK() { return WK; }, set WK(v) { WK = v; },
    set S(v) { S = v; }, get RST() { return RST; }, set RST(v) { RST = v; },
  };`,
].join('\n');

globalThis.document = { getElementById: id => { throw new Error('the calculation touched the page: ' + id); } };
vm.runInThisContext(code, { filename: 'original-page.js' });
const g = globalThis.__engine;
export const ids = g.ids;
export const VL = g.VL;
export const engine = g;

const finish = it => { let o; do o = it.next(); while (!o.done); return o.value; };

export function setInputs(raw) {
  for (const i of g.ids) {
    if (!Number.isFinite(raw[i])) throw new Error('missing input ' + i);
    g.OV[i] = raw[i];
  }
}

// Same order as calc() in the page: settings, starting shape, weightless, with gravity (both sides when tilted sideways).
export function solveStatic(raw) {
  setInputs(raw);
  g.setp();
  const r = g.rest(raw.v);
  g.RST = r;
  const { ph, th } = g, dir = m => [m * Math.sin(ph), Math.sin(th) * Math.cos(ph), -Math.cos(th) * Math.cos(ph)];
  const g0 = finish(g.sim(r, 0, g.I0));
  const g1 = ph ? finish(g.pair(r, g.I1, dir(1), dir(-1))) : finish(g.sim(r, 1, g.I1, dir(1)));
  const S = [[g0, g0], ph ? g1 : [g1, g1]];
  g.S = S;
  return { r, S, sides: ph ? 2 : 1, AN: g.AN.slice(), LW: g.LW.slice(), PB: g.PB.slice(), HS: g.HS.slice() };
}

// Same as startEx() in the page, after solveStatic() of the same inputs.
export function solveMotion(s, kind, damping = 0.35) {
  const dy = g.mkDy(kind, g.DMC(damping));
  dy.init = s.S[1][0].slice();
  finish(g.sim(g.RST, 1, 300, [0, 0, -1], null, dy));
  g.S = s.S;
  g.readyHead(dy);
  return { dy, SEW: g.SEW ? g.SEW.slice() : null };
}

export const weaken = load => g.mkW(load);
export const sha256 = a => sha(Buffer.from(a.buffer, a.byteOffset, a.byteLength));
