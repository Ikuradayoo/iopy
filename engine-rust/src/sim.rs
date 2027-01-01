//! The balance of forces. step() is one round of the JS loop at rest; motion.rs adds walking and running.

use crate::shape::{at3, dot, len, sub, wa, Shape};
use crate::topo::{Topo, JM, M, MX};
use crate::torso::Torso;
use core::f64::consts::PI;

/// Single numbers of one calculation. The order is shared with the caller.
#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct Scalars {
    pub rounds: f64, // rounds in total
    pub g: f64,      // 0 weightless, 1 with gravity
    pub fi: f64,     // share of the weight the filling carries itself
    pub kgl: f64,    // strength of the strands
    pub cq: f64,
    pub cs: f64,
    pub bb: f64,
    pub gland: f64, // share of gland
    pub gm: f64,
    pub sg: f64,
    pub v: f64,  // volume of the breast
    pub vx: f64, // volume of the tissue at the side
    pub v0: f64,
    pub bn: [f64; 3],
    pub d: [f64; 3],  // direction of gravity
    pub ct: [f64; 3], // centre of the base on the chest wall
    pub ramp: f64,    // 1: the weight grows over the first half of the rounds
    pub middle: f64,  // 1: no point may cross the middle of the body
}
pub const SCALARS: usize = core::mem::size_of::<Scalars>() / 8;

pub struct Sim {
    pub sc: Scalars,
    pub p: Vec<f64>,
    pub r0: Vec<f64>,
    pub pb: Vec<f64>,
    pub an: Vec<f64>,
    pub kt: Vec<f64>,
    pub aw: Vec<f64>,
    pub tax: Vec<f64>,
    pub mk: Vec<f64>,
    pub kq: Vec<f64>,
    pub dg: Vec<f64>,
    pub vs: Vec<f64>,
    pub lw: Vec<f64>,
    pub la0: Vec<f64>,
    pub l: Vec<f64>,
    pub w: Vec<f64>,
    pub ra: Vec<f64>,
    pub hs: Vec<f64>,     // thickness under every point
    pub strain: Vec<f64>, // pull of every strand in the last round, before its strength
    u: Vec<f64>,
    pub f: Vec<f64>,
    pub n: Vec<f64>,
    pub s: Vec<f64>,
    o: Vec<f64>,
    pub q: Vec<f64>,
    ub: [f64; 3],
    ug: [f64; 3],
    pub k: usize,
    lp: Vec<Vec<f64>>,           // ring filter as a full kernel
    waves: Vec<Vec<[f64; 6]>>,   // cos and sin of 1, 2 and 3 waves per ring
}

const GN: [f64; 4] = [1.0, 1.0, 0.985, 0.8];
const GAIN: [f64; 6] = [1.0, 0.985, 0.8, 1.0, 0.985, 0.8];

// Every index below comes from Topo, which only holds points of the grid; release builds skip the check.
macro_rules! at {
    ($v:expr, $i:expr) => {{
        debug_assert!($i < $v.len());
        unsafe { *$v.get_unchecked($i) }
    }};
}
macro_rules! add {
    ($v:expr, $i:expr, $x:expr) => {{
        debug_assert!($i < $v.len());
        unsafe { *$v.get_unchecked_mut($i) += $x }
    }};
}

impl Sim {
    pub fn new(t: &Topo) -> Self {
        let z = |n: usize| vec![0.0; n];
        let tau = 2.0 * core::f64::consts::PI;
        let ring = |n: usize, k: usize, d: usize| tau * k as f64 * d as f64 / n as f64;
        let lp = (0..=JM)
            .map(|n| {
                if n < 18 || n % 6 != 0 {
                    return vec![];
                }
                (0..n).map(|d| (1..4).fold(1.0, |s, k| s + 2.0 * GN[k] * ring(n, k, d).cos()) / n as f64).collect()
            })
            .collect();
        let waves = wave_table();
        let (n3, ne) = (t.nn * 3, t.edges.len());
        Sim {
            sc: Scalars::default(),
            p: z(n3), r0: z(n3), pb: z(n3), an: z(t.fr * 3),
            kt: z(t.nn), aw: z(t.nn), tax: z(t.nn), mk: z(t.nn),
            kq: z(t.fr), dg: z(t.fr), vs: z(t.fr), lw: z(t.fr), la0: z(t.fr),
            l: z(ne), w: z(ne), ra: z(JM), hs: z(t.fr), strain: z(t.fr),
            u: z(n3), f: z(n3), n: z(n3), s: z(t.nn), o: z(n3), q: z(n3),
            ub: [0.0; 3], ug: [0.0; 3], k: 0, lp, waves,
        }
    }

    /// Call after the inputs are filled in.
    pub fn start(&mut self) {
        self.u.fill(0.0);
        self.ub = [0.0; 3];
        self.ug = [0.0; 3];
        self.k = 0;
    }

    /// Runs up to `rounds` rounds and returns how many are left.
    /// quick = false follows the JS version operation by operation; quick = true skips work that cannot change the result
    /// and filters the rings through their waves (equal up to rounding).
    pub fn run(&mut self, t: &Topo, b: &Torso, rounds: usize, quick: bool) -> usize {
        let it = self.sc.rounds as usize;
        for _ in 0..rounds.min(it - self.k.min(it)) {
            if quick { self.step::<true>(t, b) } else { self.step::<false>(t, b) }
            self.k += 1;
        }
        it - self.k
    }

    fn step<const QUICK: bool>(&mut self, t: &Topo, b: &Torso) {
        self.forces(t);
        let c = self.sc;
        let (k, it, f3) = (self.k, c.rounds as usize, t.fx * 3);
        let Sim { p, u, f, n, s, o, q, .. } = self;

        // take out the part of the force that would change the volume, then move
        let (mut a, mut d, mut nn) = (0.0, 0.0, 0.0);
        for i in 0..t.fx {
            let e = 1.0 / s[i];
            for m in i * 3..i * 3 + 3 {
                a += f[m] * n[m] * e;
                d += n[m] * n[m] * e;
            }
        }
        a /= d;
        for i in 0..t.fx {
            let e = 0.35 / s[i];
            for m in i * 3..i * 3 + 3 {
                f[m] -= a * n[m];
                u[m] = (0.94 * u[m] + e * f[m]).min(0.4).max(-0.4);
                p[m] += u[m];
                nn += n[m] * n[m];
            }
        }

        // smooth short bumps
        for _ in 0..2 {
            spread(t, p, q);
            q[f3..].fill(0.0);
            spread(t, q, o);
            for m in 0..f3 {
                p[m] -= c.bb * o[m];
            }
        }

        if k % 4 == 0 {
            self.slip(t, 0.3);
            let Sim { p, r0, pb, waves, lp, sc, .. } = self;
            if k % 40 == 0 || k + 9 > it {
                wall::<QUICK>(t, b, p, r0, pb, &c.ct, QUICK && k > 0);
                sc.v0 = volume(t, pb) + c.sg * (c.v + c.vx);
            }
            // keep only long waves around each ring
            for i in 3..MX {
                let (n, o) = (t.cn[i], t.st[i] * 3);
                if QUICK { ring_waves(&waves[n], &GAIN, &mut p[o..o + n * 3], Some(&r0[o..o + n * 3])) } else { ring_kernel(&lp[n], &mut p[o..o + n * 3], &r0[o..o + n * 3]) }
            }
        }

        self.keep::<QUICK>(t, b, nn, if k + 9 > it { 4 } else { 1 });
    }

    /// All forces on the points, and how stiffly each point is held (s).
    pub fn forces(&mut self, t: &Topo) {
        let c = self.sc;
        let (k, fr) = (self.k, t.fr);
        let gw = 0.931 * c.g * if c.ramp > 0.0 { (2.0 * k as f64 / c.rounds).min(1.0) } else { 1.0 };
        let g = gw * (1.0 - c.fi);
        let Sim { p, r0, an, kt, aw, tax, mk, kq, dg, vs, lw, la0, l: len, w, ra, f, n, s, ub, ug, strain, .. } = self;
        n.fill(0.0);

        // springs of the filling, gland, weight
        for i in 0..t.nn {
            s[i] = kt[i] + c.g * aw[i];
            if i < fr {
                let wt = c.fi * gw * vs[i];
                for x in 0..3 {
                    let m = i * 3 + x;
                    let gl = if c.gland > 0.0 { dg[i] * c.bn[x] + kq[i] * ug[x] } else { 0.0 };
                    f[m] = kt[i] * (r0[m] + ub[x] - p[m]) + gl + wt * c.d[x];
                }
            } else {
                let wt = gw * aw[i] * tax[i];
                for x in 0..3 {
                    let m = i * 3 + x;
                    f[m] = kt[i] * (r0[m] + 0.0 - p[m]) + 0.0 + wt * c.d[x];
                }
            }
        }

        // strands: pull only when longer than their free length
        if c.kgl > 0.0 {
            for i in 0..fr {
                let m = i * 3;
                let (x, y, z) = (p[m] - an[m], p[m + 1] - an[m + 1], p[m + 2] - an[m + 2]);
                let mut l = (x * x + y * y + z * z).sqrt();
                if l == 0.0 { l = 1e-6; }
                let h = l / la0[i] - 1.0;
                strain[i] = if h > 0.0 { h + c.cq * h * h } else { 0.0 };
                if h > 0.0 {
                    let a = c.kgl * lw[i] * aw[i];
                    let q = a * (h + c.cq * h * h) / l;
                    f[m] -= q * x;
                    f[m + 1] -= q * y;
                    f[m + 2] -= q * z;
                    s[i] += a * (1.0 + 2.0 * c.cq * h) / la0[i];
                }
            }
        }

        // skin
        for (e, &[i, j]) in t.edges.iter().enumerate() {
            let (i, j) = (i as usize, j as usize);
            let (a, d) = (i * 3, j * 3);
            let (x, y, z) = (at!(p, d) - at!(p, a), at!(p, d + 1) - at!(p, a + 1), at!(p, d + 2) - at!(p, a + 2));
            let mut l = (x * x + y * y + z * z).sqrt();
            if l == 0.0 { l = 1e-6; }
            let (le, we) = (at!(len, e), at!(w, e));
            let h = l / le - 1.0;
            let v = if h > 0.5 { h - 0.5 } else { 0.0 };
            let q = we * (if h > 0.0 { h + 3.0 * h * h + 30.0 * v * v } else { c.cs * h }) / l;
            let r = we * (if h > 0.0 { 1.0 + 6.0 * h + 60.0 * v } else { 0.3 }) / le;
            add!(s, i, r);
            add!(s, j, r);
            add!(f, a, q * x);
            add!(f, a + 1, q * y);
            add!(f, a + 2, q * z);
            add!(f, d, -(q * x));
            add!(f, d + 1, -(q * y));
            add!(f, d + 2, -(q * z));
        }

        // outward areas, and the pressure of the rest of the weight
        for &[i, j, r] in &t.tris {
            let (i, j, r) = (i as usize * 3, j as usize * 3, r as usize * 3);
            let (pi, pj, pr) = ([at!(p, i), at!(p, i + 1), at!(p, i + 2)], [at!(p, j), at!(p, j + 1), at!(p, j + 2)], [at!(p, r), at!(p, r + 1), at!(p, r + 2)]);
            let (ux, uy, uz) = (pj[0] - pi[0], pj[1] - pi[1], pj[2] - pi[2]);
            let (vx, vy, vz) = (pr[0] - pi[0], pr[1] - pi[1], pr[2] - pi[2]);
            let (x, y, z) = ((uy * vz - uz * vy) / 6.0, (uz * vx - ux * vz) / 6.0, (ux * vy - uy * vx) / 6.0);
            let h = c.sg * g * (c.d[0] * (pi[0] + pj[0] + pr[0]) + c.d[1] * (pi[1] + pj[1] + pr[1]) + c.d[2] * (pi[2] + pj[2] + pr[2])) / 3.0;
            for m in [i, j, r] {
                let a = at!(mk, m / 3);
                add!(n, m, x * a);
                add!(n, m + 1, y * a);
                add!(n, m + 2, z * a);
                add!(f, m, x * h * a);
                add!(f, m + 1, y * h * a);
                add!(f, m + 2, z * h * a);
            }
        }

        // rim of the base
        let (wr, dn) = (c.fi * gw * c.v / JM as f64, c.d[0] * c.bn[0] + c.d[1] * c.bn[1] + c.d[2] * c.bn[2]);
        for j in 0..JM {
            let m = (fr + j) * 3;
            s[fr + j] += ra[j];
            for x in 0..3 {
                f[m + x] += ra[j] * (r0[m + x] - p[m + x]) + wr * (c.d[x] - dn * c.bn[x]);
            }
        }
    }

    /// Common slip of the gland and of the whole base along the chest wall.
    pub fn slip(&mut self, t: &Topo, rate: f64) {
        let (c, fr) = (self.sc, t.fr);
        let Sim { p, r0, kq, ub, ug, .. } = self;
        if c.gland > 0.0 && c.gm > 0.0 {
            let (mut sum, mut a) = (0.0, [0.0; 3]);
            for i in 0..fr {
                if kq[i] > 0.0 {
                    sum += kq[i];
                    for x in 0..3 {
                        a[x] += kq[i] * (p[i * 3 + x] - r0[i * 3 + x] - ub[x]);
                    }
                }
            }
            let e = a[0] * c.bn[0] + a[1] * c.bn[1] + a[2] * c.bn[2];
            if sum > 0.0 {
                for x in 0..3 {
                    ug[x] += rate * (c.gm * (a[x] - e * c.bn[x]) / sum - ug[x]);
                }
            }
        }
        for x in 0..3 {
            ub[x] = 0.0;
            for j in 0..JM {
                let m = (fr + j) * 3 + x;
                ub[x] += (p[m] - r0[m]) / JM as f64;
            }
        }
        let d = ub[0] * c.bn[0] + ub[1] * c.bn[1] + ub[2] * c.bn[2];
        for x in 0..3 {
            ub[x] -= d * c.bn[x];
        }
    }

    /// Restores the volume and keeps the points out of the trunk. nn: sum of the squared outward areas.
    pub fn keep<const QUICK: bool>(&mut self, t: &Topo, b: &Torso, nn: f64, times: usize) {
        for _ in 0..times {
            let la = (self.sc.v0 - volume(t, &self.p)) / nn;
            for m in 0..t.fx * 3 {
                self.p[m] += la * self.n[m];
            }
            for i in 0..t.fx {
                b.push::<QUICK>(&mut self.p[i * 3..i * 3 + 3], self.sc.middle > 0.0);
            }
        }
    }

    /// Chest wall under the points as they are now, and the volume to keep.
    pub fn follow_wall(&mut self, t: &Topo, b: &Torso) {
        let c = self.sc;
        wall::<true>(t, b, &self.p, &self.r0, &mut self.pb, &c.ct, true);
        self.sc.v0 = volume(t, &self.pb) + c.sg * (c.v + c.vx);
    }

    /// Everything that stays the same during the rounds. Mirrors the first part of sim() in engine-js.
    /// init: starting points of a run or walk; left: strength left in every strand; stretch: skin load per edge.
    pub fn prepare(&mut self, t: &Topo, b: &Torso, sh: &Shape, g: f64, rounds: usize, d: [f64; 3], middle: bool, init: Option<&[f64]>, left: Option<&[f64]>, stretch: Option<&[f64]>) {
        let (i, fr) = (sh.i, sh.fr);
        let (ks, a, sq) = (0.4 * i.e, i.r, i.u.sqrt());
        let (gmx, gf, gk, ua, fi, gl) = (i.X / 100.0, i.A / 100.0, i.K, i.L / 100.0, (i.N / 100.0).max(0.01), i.G);
        let (ring, share) = (t.rings(), t.shares());
        let p0 = &sh.p;
        let dist = |a: usize, b: usize| len(sub(at3(p0, a), at3(p0, b)));
        let area: Vec<f64> = t.tris.iter().map(|&[i, j, k]| {
            let (x, y, z) = (dist(i as usize, j as usize), dist(j as usize, k as usize), dist(k as usize, i as usize));
            let s = (x + y + z) / 2.0;
            (s * (s - x) * (s - y) * (s - z)).max(0.0).sqrt()
        }).collect();
        let areola = |z: f64| if z < i.w - 0.01 { 1.0 } else if z < i.w + 0.01 { 0.5 } else { 0.0 };
        for (e, &[u, v]) in t.edges.iter().enumerate() {
            let (u, v) = (u as usize, v as usize);
            let l = dist(u, v).max(0.03);
            let up = (sh.up[u] + sh.up[v]) / 2.0;
            let inner = u.min(v) < t.fr;
            let along = ((sh.z[u] - sh.z[v]) / l).powi(2).min(1.0);
            let more = match stretch { Some(q) if inner => i.O / 100.0 * q[e], _ => 0.0 };
            self.l[e] = l * (1.0 + (i.l / 100.0 * up + if inner { i.x / 100.0 } else { 0.0 }) * along + more);
            let [s0, s1] = t.sides[e];
            let both = area[s0 as usize] + if s1 < 0 { 0.0 } else { area[s1 as usize] };
            self.w[e] = 0.4 * i.J * ks * 0.395 * 150.0 * both / l * (1.0 + (i.h - 1.0) * up) * (1.0 + (i.n - 1.0) * areola((sh.z[u] + sh.z[v]) / 2.0));
        }
        self.p.copy_from_slice(p0);
        for k in 0..t.nn {
            b.push::<false>(&mut self.p[k * 3..k * 3 + 3], true);
        }
        self.r0.copy_from_slice(&self.p);
        self.tax.copy_from_slice(&sh.tax);
        self.kt.fill(0.0);
        self.aw.fill(0.0);
        let kc = ks * 5.25 / fr.hc / (1.0 + (fr.hc / 5.0).powi(3));
        // how firmly the surrounding skin holds: loosely above
        let hold = |k: usize| {
            if !(ua > 0.0) { return 1.0; }
            let d = sh.z[k] - sh.z[t.fr + (k - t.nb) % JM];
            1.0 - 0.97 * ua * (wa(share[k]).cos().max(0.0) * 1.4).min(1.0) * (-(d / 5.0).powi(4)).exp()
        };
        for (q, tri) in t.tris.iter().enumerate() {
            for &k in tri {
                let k = k as usize;
                self.kt[k] += kc * area[q] / 3.0;
                self.aw[k] += area[q] / 3.0;
                if k >= t.nb {
                    self.kt[k] += hold(k) * area[q] / 3.0 / (1.0 / 4.0 + self.tax[k] / (ks * 2.0 * 1.5));
                }
            }
        }
        if let Some(q) = init {
            self.p.copy_from_slice(q);
        }
        for k in 0..t.nn {
            self.mk[k] = if k < t.nb { 1.0 } else { (1.0 - (sh.z[k] - sh.z[t.fr + (k - t.nb) % JM]) / 2.0).max(0.0) };
        }
        let x0 = i.d / 2.0;
        let ct = [x0, b.front(x0, 0.0), 0.0];
        wall::<false>(t, b, &self.p, &self.r0, &mut self.pb, &ct, false);

        // strands: where they start on the chest wall, free length and share of the strength
        let (mut q, mut all) = (0.0, 0.0);
        for k in 0..t.fr {
            let (w, r) = (wa(share[k]), ring[k] as f64 / M as f64);
            let base = (i.T * (2.0 * r.powf(0.6) - 1.0) + r * (i.U * w.cos() + i.W * w.sin())).exp();
            q += base * self.aw[k];
            all += self.aw[k];
            self.lw[k] = left.map_or(1.0, |v| v[k]) * base;
        }
        let (dir, mut sv) = (i.D * PI / 180.0, 0.0);
        for k in 0..t.fr {
            self.lw[k] *= all / q;
            let fan = i.Q / 100.0 * a * (ring[k] as f64 / M as f64) * wa(share[k]).sin();
            let pb = at3(&self.pb, k);
            let mut p: [f64; 3] = core::array::from_fn(|c| ct[c] + 0.7 * (pb[c] - ct[c]) + 0.65 * a * (dir.cos() * fr.e2[c] + dir.sin() * fr.e1[c]) + fan * fr.e1[c]);
            p[0] = p[0].max(0.3);
            b.project(&mut p, 1.0, 5);
            let h = dot(sub(at3(p0, k), pb), fr.bn).max(0.6);
            self.hs[k] = h;
            self.vs[k] = self.aw[k] * h;
            sv += self.vs[k];
            self.an[k * 3..k * 3 + 3].copy_from_slice(&p);
            self.la0[k] = len(sub(at3(p0, k), p)).max(0.8) * (1.0 - i.S / 100.0);
        }

        // rim of the base: firm below and inside, loose above
        for j in 0..JM {
            let (x, y) = (t.fr + (j + 1) % JM, t.fr + (j + JM - 1) % JM);
            let rl = len(sub(at3(&self.p, x), at3(&self.p, y))) / 2.0;
            let w = wa(j as f64 / JM as f64);
            let (c, s) = (w.cos(), w.sin());
            self.ra[j] = if i.j > 0.0 { rl / 0.052 / i.j * (c * c * if c > 0.0 { 0.2 * (1.0 - 0.9 * ua) } else { 1.0 } + s * s * if s > 0.0 { 0.5 } else { 1.0 }) } else { 1e4 };
        }

        // filling and gland
        let fm = gf * gmx;
        let xm = (gk - 1.0) / (gk + 2.0);
        let hm = if fm > 0.0 { (1.0 + 2.0 * xm * fm) / (1.0 - xm * fm) - 1.0 } else { 0.0 };
        let cm = 1.0 - gmx;
        let gw = i.R / 100.0;
        let mut grown = vec![0.0; t.fr];
        self.kq.fill(0.0);
        self.dg.fill(0.0);
        for k in 0..t.fr {
            self.vs[k] *= i.v / sv;
            let kb = fi * ks * 2.0 * 1.5 * self.vs[k] / self.hs[k] / self.hs[k];
            self.kt[k] += kb;
            if gf > 0.0 {
                let x = sub(at3(p0, k), fr.bo);
                let (u, v) = (dot(x, fr.e1), dot(x, fr.e2));
                let q = (u / (a / sq) - i.C / 100.0).hypot(v / (a * sq) - i.B / 100.0 - fr.tip_shift) / gw;
                let hg = 3.0 * gf * i.v / (PI * gw * gw * a * a);
                let cone = 1.0 - ((q * q + 0.04).sqrt() - 0.2) / 0.8198;
                let g = ((1.15 - q) / 0.3).min(1.0).max(0.0);
                self.kq[k] = (gk - 1.0) * kb * g * cm;
                let kg = self.kq[k] + hm * kb * (1.0 - g * cm);
                grown[k] = (1.0 + hg * cone - self.hs[k]).max(0.0) * 11.0 * g / (1.0 + 11.0 * g) * (1.0 - gmx + gmx * 0.9);
                self.dg[k] = grown[k] * (kb + kg);
                self.kt[k] += kg;
            }
        }
        if gmx > 0.0 && gf > 0.0 {
            for (e, &[u, v]) in t.edges.iter().enumerate() {
                let (u, v) = (u as usize, v as usize);
                let at = |k: usize| if k < t.fr { grown[k] } else { 0.0 };
                let (du, dv, l) = (at(u), at(v), dist(u, v));
                if (du == 0.0 && dv == 0.0) || l < 1e-6 {
                    continue;
                }
                let x = sub(at3(p0, u), at3(p0, v));
                let y: [f64; 3] = core::array::from_fn(|c| x[c] + (du - dv) * fr.bn[c]);
                self.l[e] *= 1.0 + gmx * (len(y) / l - 1.0);
            }
        }
        self.sc = Scalars { rounds: rounds as f64, g, fi, kgl: 1.7 * gl, cq: 5.0, cs: 0.02, bb: 0.3, gland: gf, gm: 0.95, sg: 1.0, v: i.v, vx: fr.vx, v0: volume(t, &self.pb) + i.v + fr.vx, bn: fr.bn, d, ct, ramp: if init.is_some() { 0.0 } else { 1.0 }, middle: if middle { 1.0 } else { 0.0 } };
        self.start();
    }
}

/// Mean difference to the neighbours.
pub fn spread(t: &Topo, from: &[f64], to: &mut [f64]) {
    to.fill(0.0);
    for &[i, j] in &t.edges {
        let (i, j) = (i as usize * 3, j as usize * 3);
        for x in 0..3 {
            let d = at!(from, j + x) - at!(from, i + x);
            add!(to, i + x, d);
            add!(to, j + x, -d);
        }
    }
    for i in 0..t.nn {
        for x in 0..3 {
            to[i * 3 + x] /= t.degree[i];
        }
    }
}

pub fn volume(t: &Topo, p: &[f64]) -> f64 {
    let mut s = 0.0;
    for &[i, j, k] in &t.tris {
        let (i, j, k) = (i as usize * 3, j as usize * 3, k as usize * 3);
        s += at!(p, i) * (at!(p, j + 1) * at!(p, k + 2) - at!(p, j + 2) * at!(p, k + 1))
            + at!(p, i + 1) * (at!(p, j + 2) * at!(p, k) - at!(p, j) * at!(p, k + 2))
            + at!(p, i + 2) * (at!(p, j) * at!(p, k + 1) - at!(p, j + 1) * at!(p, k));
    }
    s / 6.0
}

/// Chest wall under every point. The surrounding skin uses its starting place, so that part never changes.
fn wall<const QUICK: bool>(t: &Topo, b: &Torso, p: &[f64], r0: &[f64], pb: &mut [f64], ct: &[f64; 3], skip_outer: bool) {
    for i in 0..=MX {
        if i > M && skip_outer {
            break;
        }
        for j in 0..t.cn[i] {
            let m = (t.st[i] + j) * 3;
            if i > M {
                pb[m..m + 3].copy_from_slice(&r0[m..m + 3]);
            } else {
                let x = j as f64 / t.cn[i] as f64 * JM as f64;
                let (n, f) = (x.floor() as usize, x - x.floor());
                let (u, v) = ((t.st[M] + n % JM) * 3, (t.st[M] + (n + 1) % JM) * 3);
                for c in 0..3 {
                    pb[m + c] = ct[c] + ((1.0 - f) * p[u + c] + f * p[v + c] - ct[c]) * i as f64 / M as f64;
                }
            }
            b.settle::<QUICK>(&mut pb[m..m + 3]);
        }
    }
}

fn ring_kernel(c: &[f64], p: &mut [f64], r0: &[f64]) {
    let n = c.len();
    let mut d = [[0.0f64; 3]; JM * 2];
    for j in 0..n {
        for x in 0..3 {
            d[j][x] = p[j * 3 + x] - r0[j * 3 + x];
        }
        d[j + n] = d[j];
    }
    for j in 0..n {
        let mut s = [0.0; 3];
        for (k, v) in c.iter().zip(&d[j..j + n]) {
            for x in 0..3 {
                s[x] += k * v[x];
            }
        }
        for x in 0..3 {
            p[j * 3 + x] = r0[j * 3 + x] + s[x];
        }
    }
}

/// The same filter written as its waves (cosines, then sines): about a fifth of the work on a full ring.
/// With r0 only the difference to r0 is filtered.
pub fn ring_waves<const W: usize>(w: &[[f64; W]], gain: &[f64; W], p: &mut [f64], r0: Option<&[f64]>) {
    let n = w.len();
    let base = |j: usize| r0.map_or(0.0, |r| r[j]);
    let (mut mean, mut a) = ([0.0; 3], [[0.0; 3]; W]);
    for j in 0..n {
        for x in 0..3 {
            let d = p[j * 3 + x] - base(j * 3 + x);
            mean[x] += d;
            for h in 0..W {
                a[h][x] += w[j][h] * d;
            }
        }
    }
    for x in 0..3 {
        mean[x] /= n as f64;
        for h in 0..W {
            a[h][x] *= 2.0 * gain[h] / n as f64;
        }
    }
    for j in 0..n {
        for x in 0..3 {
            let mut s = mean[x];
            for h in 0..W {
                s += w[j][h] * a[h][x];
            }
            p[j * 3 + x] = base(j * 3 + x) + s;
        }
    }
}

/// Cosines and sines of the first waves on every ring size (empty where the filter is not used).
pub fn wave_table<const W: usize>() -> Vec<Vec<[f64; W]>> {
    (0..=JM)
        .map(|n| {
            if n < 18 || n % 6 != 0 {
                return vec![];
            }
            (0..n)
                .map(|d| {
                    core::array::from_fn(|i| {
                        let x = 2.0 * PI * (i % (W / 2) + 1) as f64 * d as f64 / n as f64;
                        if i < W / 2 { x.cos() } else { x.sin() }
                    })
                })
                .collect()
        })
        .collect()
}
