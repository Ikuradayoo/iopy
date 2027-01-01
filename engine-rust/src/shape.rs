//! From the 39 inputs to the weightless starting shape: trunk, round cap, surrounding skin. Mirrors setp() and rest() of engine-js.

use crate::sim::volume;
use crate::topo::{Topo, JM, M};
use crate::torso::{Torso, DZ, TN, Z0};
use core::f64::consts::PI;

pub const KO: usize = 8;

/// The inputs, in the order in which the page sends them.
#[repr(C)]
#[derive(Clone, Copy, Default)]
#[allow(non_snake_case)]
pub struct Inputs {
    pub v: f64, pub b: f64, pub f: f64, pub m: f64, pub k: f64, pub p: f64, pub q: f64, pub G: f64, pub S: f64, pub T: f64,
    pub U: f64, pub W: f64, pub D: f64, pub Q: f64, pub E: f64, pub O: f64, pub A: f64, pub R: f64, pub K: f64, pub X: f64,
    pub B: f64, pub C: f64, pub J: f64, pub x: f64, pub h: f64, pub l: f64, pub N: f64, pub e: f64, pub r: f64, pub u: f64,
    pub d: f64, pub I: f64, pub L: f64, pub M: f64, pub j: f64, pub F: f64, pub n: f64, pub w: f64, pub P: f64,
}
pub const INPUTS: usize = core::mem::size_of::<Inputs>() / 8;

/// What the drawing needs besides the points.
#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct Frame {
    pub b0: [f64; 3], // centre of the base on the skin
    pub bn: [f64; 3], // outward there
    pub e1: [f64; 3], // to the side
    pub e2: [f64; 3], // up along the chest
    pub bo: [f64; 3], // centre of the base on the chest wall
    pub tip_shift: f64,
    pub hc: f64, // height of the cap
    pub vx: f64, // volume of the tissue at the side
    pub nz: f64,
    pub ls: f64,
}
pub const FRAME: usize = core::mem::size_of::<Frame>() / 8;

pub struct Shape {
    pub i: Inputs,
    pub fr: Frame,
    pub p: Vec<f64>,
    pub z: Vec<f64>, // distance from the tip along the surface
    pub up: Vec<f64>, // how much a point belongs to the upper side
    pub tax: Vec<f64>,
}

pub fn wa(s: f64) -> f64 {
    2.0 * PI * s - 0.55 * (2.0 * PI * s).sin()
}
pub fn dot(a: [f64; 3], b: [f64; 3]) -> f64 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
pub fn len(a: [f64; 3]) -> f64 {
    dot(a, a).sqrt()
}
pub fn at3(p: &[f64], i: usize) -> [f64; 3] {
    [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]
}
pub fn sub(a: [f64; 3], b: [f64; 3]) -> [f64; 3] {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

const AN0: [[f64; 3]; 17] = [[-12., 5.4, 0.06], [-8., 5.4, 0.06], [-5., 6., 0.07], [-3., 8.6, 0.09], [-1., 13., 0.11], [1., 16.4, 0.12], [4., 17., 0.13], [7., 15.6, 0.17], [10., 14.1, 0.19], [13., 13.5, 0.19], [22., 13.3, 0.2], [27., 13.2, 0.3], [35., 14.9, 0.375], [42., 16.6, 0.36], [50., 17.65, 0.3], [58., 17.4, 0.28], [70., 17.2, 0.27]];
const CTF: [[f64; 3]; 26] = [[-12., -2.2, 0.03], [-8., -2.2, 0.03], [-4., -1.7, 0.05], [-2., -0.6, 0.08], [0., 0.93, 0.12], [1., 2., 0.13], [2., 2.8, 0.15], [3., 3.4, 0.16], [4., 3.88, 0.17], [5., 4.3, 0.17], [6., 4.65, 0.17], [7., 4.88, 0.17], [8., 5.03, 0.17], [9., 5.12, 0.17], [10., 5.18, 0.17], [12., 5.2, 0.18], [14., 5.22, 0.2], [16., 5.2, 0.22], [20., 5.05, 0.28], [24., 4.9, 0.35], [29., 5.7, 0.44], [35., 6.7, 0.5], [42., 5.9, 0.45], [50., 4.3, 0.3], [58., 2.6, 0.2], [70., 2., 0.2]];
const BKG: [[f64; 3]; 14] = [[-12., -7.2, -0.05], [-8., -7.4, -0.05], [-4., -8., -0.07], [0., -9., -0.1], [6., -10., -0.13], [12., -10.5, -0.15], [16., -10.3, -0.15], [22., -9.2, -0.17], [30., -7.8, -0.2], [35., -7.5, -0.22], [42., -8.9, -0.23], [50., -11.5, -0.24], [58., -10.6, -0.2], [70., -9., -0.2]];
const PW: [[f64; 3]; 9] = [[-12., 2., 0.], [-4., 2., 0.], [0., 2.1, 0.], [6., 2.35, 0.], [11., 2.65, 0.], [20., 2.6, 0.], [28., 2.35, 0.], [40., 2.2, 0.], [70., 2.2, 0.]];

fn table(t: &[[f64; 3]], s: f64, d: f64) -> f64 {
    let mut i = 0;
    while i < t.len() - 2 && s > t[i + 1][0] {
        i += 1;
    }
    let u = ((s - t[i][0]) / (t[i + 1][0] - t[i][0])).min(1.0).max(0.0);
    let v = |q: &[f64; 3]| q[1] + q[2] * d;
    v(&t[i]) * (1.0 - u) + v(&t[i + 1]) * u
}

fn smooth(q: &mut [f64; TN]) {
    let n = (5.0 / DZ) as i32;
    let old = *q;
    for i in 0..TN {
        let (mut a, mut b) = (0.0, 0.0);
        for k in -n..=n {
            let j = (i as i32 + k).max(0).min(TN as i32 - 1) as usize;
            let w = (-0.5 * (k as f64 * DZ / 1.3).powi(2)).exp();
            a += w * old[j];
            b += w;
        }
        q[i] = a / b;
    }
}

/// BMI without the extra weight of the breasts.
fn body_bmi(i: &Inputs) -> f64 {
    let (mut q, h) = (i.b, i.f / 100.0);
    for _ in 0..60 {
        let usual = (430.0 + 33.0 * (q - 22.0)).max(80.0);
        q += 0.5 * (i.b - 1.9 * (i.v - usual) / 1000.0 / h / h - q);
    }
    q.max(15.0)
}

fn build_torso(t: &mut Torso, bmi: f64, height: f64, hunch: f64, tilt: f64, nz: f64) {
    let (ls, d) = (height / 163.0, (bmi - 25.3).min(30.0).max(-10.0));
    let (mut fr, mut bk, mut yk) = ([0.0; TN], [0.0; TN], 0.0);
    let rad = PI / 180.0;
    for i in 0..TN {
        let z = Z0 + i as f64 * DZ;
        let (zl, s) = (z / ls, nz - z / ls);
        t.a[i] = ls * table(&AN0, s, d);
        t.p[i] = table(&PW, s, 0.0);
        let zf = zl.min(nz).max(-10.0);
        let lean = zl.max(-14.0) * (tilt * rad).tan();
        fr[i] = ls * (5.0 + table(&CTF, s, d) - zf * (6.4 * rad).tan() - lean);
        bk[i] = ls * (table(&BKG, s, d) - lean);
        let u = ((zl + 10.0) / 24.0).min(1.0).max(0.0);
        yk += (hunch * u * u * (3.0 - 2.0 * u) * rad).tan() * DZ;
        fr[i] += yk;
        bk[i] += yk;
    }
    smooth(&mut t.a);
    smooth(&mut t.p);
    smooth(&mut fr);
    smooth(&mut bk);
    for i in 0..TN {
        t.c[i] = (fr[i] + bk[i]) / 2.0;
        t.b[i] = (fr[i] - bk[i]) / 2.0;
    }
}

fn ring_radius(ar0: f64, i: usize, l: f64, q: f64, m: usize) -> f64 {
    if m == 0 {
        return l * i as f64 / M as f64;
    }
    let e = ar0 / q;
    if i <= m { e * i as f64 / m as f64 } else { e + (l - e) * (i - m) as f64 / (M - m) as f64 }
}
/// Rings inside the areola; 0 when it is nearly as large as the base.
fn tip_rings(ar0: f64, smallest: f64, mean: f64) -> usize {
    if ar0 > 0.8 * smallest { 0 } else { (M as f64 * ar0 / mean + 0.5).floor().min(M as f64 - 2.0).max(3.0) as usize }
}

impl Shape {
    pub fn new(t: &Topo) -> Self {
        Shape { i: Inputs::default(), fr: Frame::default(), p: vec![0.0; t.nn * 3], z: vec![0.0; t.nn], up: vec![0.0; t.nn], tax: vec![0.0; t.nn] }
    }

    pub fn build(&mut self, t: &Topo, b: &mut Torso) {
        let i = self.i;
        self.fr.ls = i.f / 163.0;
        self.fr.nz = 13.6 + i.I / self.fr.ls;
        build_torso(b, body_bmi(&i), i.f, i.m, i.k - 6.0, self.fr.nz);
        self.cap(t, b);
        self.shift_tip(t);
    }

    fn cap(&mut self, t: &Topo, b: &Torso) {
        let (a, v, x0, ar0, us) = (self.i.r, self.i.v, self.i.d / 2.0, self.i.w, self.i.M / 100.0);
        let y0 = b.front(x0, 0.0);
        let g = b.gradient::<false>(x0, y0, 0.0);
        let gl = len(g);
        let n = [g[0] / gl, g[1] / gl, g[2] / gl];
        let q = n[0].hypot(n[1]);
        let (e1, e2) = ([n[1] / q, -n[0] / q, 0.0], [-n[0] * n[2] / q, -n[1] * n[2] / q, q]);
        let (sx, sz) = (1.0 / self.i.u.sqrt(), self.i.u.sqrt());
        let w0 = 0.02 / gl;
        let o = [x0, y0, 0.0];
        let f = &mut self.fr;
        (f.bn, f.e1, f.e2, f.bo) = (n, e1, e2, o);
        f.b0 = [x0 + w0 * n[0], y0 + w0 * n[1], w0 * n[2]];
        let (mut lo, mut hi, mut hc) = (0.0, 60.0, 0.0);
        for _ in 0..50 {
            hc = (lo + hi) / 2.0;
            if PI * hc * (3.0 * a * a + hc * hc) / 6.0 < v { lo = hc } else { hi = hc }
        }
        f.hc = hc;
        self.p.fill(0.0);
        self.z.fill(0.0);
        self.up.fill(0.0);
        let stretch = |w: f64| 1.0 + us * w.cos().max(0.0).powi(2);

        if hc < 0.6 * a {
            // flat: a cap measured from the chest wall
            let mr = if ar0 > 0.8 * a * sz { 0 } else { tip_rings(ar0, f64::MAX, a) };
            let r = (a * a + hc * hc) / 2.0 / hc;
            for i in 0..=M {
                for j in 0..t.cn[i] {
                    let (m, w) = (t.st[i] + j, wa(j as f64 / t.cn[i] as f64));
                    let qs = (sx * w.sin()).hypot(sz * w.cos());
                    let d = ring_radius(ar0, i, a, qs, mr);
                    let mut p = [0.0; 3];
                    for c in 0..3 {
                        p[c] = o[c] + d * (w.sin() * sx * e1[c] + w.cos() * sz * stretch(w) * e2[c]);
                    }
                    b.project(&mut p, 1.0, 6);
                    let u = (r * r - d * d).sqrt() - (r - hc);
                    for c in 0..3 {
                        self.p[m * 3 + c] = p[c] + u * n[c];
                    }
                    self.z[m] = d * qs;
                    self.up[m] = (1.5 * w.cos().max(0.0) * (PI / 2.0 * d / a).sin()).min(1.0);
                }
            }
        } else {
            // full: part of a ball that stands on the trunk and encloses the volume
            let outside = |c: f64| {
                let r = a.hypot(c);
                let g = r / 16.0;
                let mut s = 0.0;
                let mut x = -r + g / 2.0;
                while x < r {
                    let mut y = -r + g / 2.0;
                    while y < r {
                        let mut z = -r + g / 2.0;
                        while z < r {
                            if x * x + y * y + z * z < r * r {
                                let p: [f64; 3] = core::array::from_fn(|i| o[i] + (c + z) * n[i] + x * sx * e1[i] + y * sz * e2[i]);
                                if p[1] > 0.0 && b.level_quick(p[0], p[1], p[2]) > 1.0 {
                                    s += 1.0;
                                }
                            }
                            z += g;
                        }
                        y += g;
                    }
                    x += g;
                }
                s * g * g * g
            };
            let (mut lo, mut hi) = (-6.0, 20.0);
            for _ in 0..14 {
                let m = (lo + hi) / 2.0;
                if outside(m) < v { lo = m } else { hi = m }
            }
            let c = lo;
            let r = a.hypot(c);
            let at = |tt: f64, w: f64| -> [f64; 3] {
                let (u, v, k) = (r * tt.sin() * w.sin(), r * tt.sin() * w.cos() * stretch(w), c + r * tt.cos());
                core::array::from_fn(|i| o[i] + k * n[i] + u * sx * e1[i] + v * sz * e2[i])
            };
            let edge = |w: f64| {
                let (mut l, mut h) = (0.2, 3.1);
                for _ in 0..22 {
                    let x = (l + h) / 2.0;
                    let p = at(x, w);
                    if b.level(p[0], p[1], p[2]) > 1.0 && p[1] > -3.0 { l = x } else { h = x }
                }
                l
            };
            let (mut lm, mut la): (f64, f64) = (99.0, 0.0);
            for k in 0..24 {
                let w = PI * k as f64 / 12.0;
                let q = edge(w) * r * (sx * w.sin()).hypot(sz * w.cos());
                lm = lm.min(q);
                la += q / 24.0;
            }
            let mr = tip_rings(ar0, lm, la);
            for i in 0..=M {
                for j in 0..t.cn[i] {
                    let (m, w) = (t.st[i] + j, wa(j as f64 / t.cn[i] as f64));
                    let (l, qs) = (edge(w), (sx * w.sin()).hypot(sz * w.cos()));
                    let tt = ring_radius(ar0, i, l * r, qs, mr) / r;
                    self.z[m] = tt * r * qs;
                    self.p[m * 3..m * 3 + 3].copy_from_slice(&at(tt, w));
                    self.up[m] = (1.5 * w.cos().max(0.0) * tt.sin()).min(1.0);
                }
            }
        }
        self.surround(t, b, a * sx, a * sz);
        self.side(t, b);
    }

    /// The skin around the breast, and a smooth transition over the rim.
    fn surround(&mut self, t: &Topo, b: &Torso, ax: f64, az: f64) {
        const OW: f64 = 8.0;
        let Frame { b0, bn: n, e1, e2, .. } = self.fr;
        let p = &mut self.p;
        for j in 0..JM {
            let w = wa(j as f64 / JM as f64);
            let (u, v) = (w.sin() * ax, w.cos() * az);
            let l = u.hypot(v);
            let d: [f64; 3] = core::array::from_fn(|c| (u * e1[c] + v * e2[c]) / l);
            let mut x = at3(p, t.fr + j);
            b.settle::<false>(&mut x);
            let wd = (if d[0] < 0.0 { OW.min((x[0] - 0.06) / -d[0]) } else { OW }).max(0.4);
            for i in 1..=KO {
                for c in 0..3 {
                    x[c] += d[c] * wd / KO as f64;
                }
                b.settle::<false>(&mut x);
                x[0] = x[0].max(0.05);
                let m = t.st[M + i] + j;
                p[m * 3..m * 3 + 3].copy_from_slice(&x);
                self.z[m] = self.z[t.fr + j] + wd * i as f64 / KO as f64;
            }
        }
        let mut foot = p.clone();
        for i in t.fr..t.nn {
            b.settle::<false>(&mut foot[i * 3..i * 3 + 3]);
        }
        let v0 = volume(t, &foot);
        let (i0, i1) = (t.st[M - 6], t.st[M + 7]);
        let (ring, share) = (t.rings(), t.shares());
        let mut x = vec![0.0; t.nn * 3];
        for _ in 0..40 {
            x.fill(0.0);
            for &[i, j] in &t.edges {
                let (i, j) = (i as usize * 3, j as usize * 3);
                for c in 0..3 {
                    x[i + c] += p[j + c];
                    x[j + c] += p[i + c];
                }
            }
            for i in i0..i1 {
                let g = ring[i] as f64;
                let f = 0.5 * 1f64.min((g - (M as f64 - 7.0)) / 3.0).min((M as f64 + 8.0 - g) / 3.0) * (0.1 + 0.9 * ((1.0 + wa(share[i]).cos()) / 2.0).powf(0.7));
                for c in 0..3 {
                    p[i * 3 + c] += f * (x[i * 3 + c] / t.degree[i] - p[i * 3 + c]);
                }
                b.push::<false>(&mut p[i * 3..i * 3 + 3], true);
            }
        }
        let dv = (volume(t, p) - v0) / self.i.v;
        for i in 0..t.st[M - 3] {
            let h = dot(sub(at3(p, i), b0), n).max(0.0);
            let f = h * dv * 1f64.min((M as f64 - 3.0 - ring[i] as f64) / 4.0);
            for c in 0..3 {
                p[i * 3 + c] -= f * n[c];
            }
        }
    }

    /// Extra tissue towards the armpit.
    fn side(&mut self, t: &Topo, b: &Torso) {
        self.tax.fill(0.0);
        self.fr.vx = 0.0;
        let ax = self.i.F;
        if !(ax > 0.0) {
            return;
        }
        let v0 = volume(t, &self.p);
        let share = t.shares();
        for i in t.fr..t.fx {
            let w = wa(share[i]);
            let u = if w > PI { w - 2.0 * PI } else { w };
            let d = self.z[i] - self.z[t.fr + (i - t.fr) % JM];
            let bell = |x: f64, c: f64, s: f64| ((x - c) / s).powi(2);
            let h = ax * (-bell(u, 1.0, 0.55) - bell(d, 3.4, 1.7)).exp().max(0.6 * (-bell(u, 1.75, 0.5) - bell(d, 2.6, 1.8)).exp());
            self.tax[i] = h;
            let q = at3(&self.p, i);
            let g = b.gradient::<false>(q[0], q[1], q[2]);
            let l = len(g);
            for c in 0..3 {
                self.p[i * 3 + c] += h * g[c] / l;
            }
        }
        self.fr.vx = volume(t, &self.p) - v0;
    }

    /// Moves the tip down on the unchanged surface.
    fn shift_tip(&mut self, t: &Topo) {
        self.fr.tip_shift = 0.0;
        let ns = self.i.P / 100.0;
        if ns == 0.0 {
            return;
        }
        let q = self.p.clone();
        let (ring, share) = (t.rings(), t.shares());
        let inverse = |w: f64| {
            let t = w.rem_euclid(2.0 * PI);
            let mut s = t / (2.0 * PI);
            for _ in 0..12 {
                s -= (wa(s) - t) / (2.0 * PI - 0.55 * 2.0 * PI * (2.0 * PI * s).cos());
            }
            s.rem_euclid(1.0)
        };
        let at = |g: usize, s: f64, c: usize| {
            if g == 0 {
                return q[c];
            }
            let n = t.cn[g];
            let x = s * n as f64;
            let j = x.floor();
            let (f, j) = (x - j, j as usize);
            q[(t.st[g] + j % n) * 3 + c] * (1.0 - f) + q[(t.st[g] + (j + 1) % n) * 3 + c] * f
        };
        for i in 0..t.fr {
            let (p, w) = (ring[i] as f64 / M as f64, wa(share[i]));
            let (x, y) = (p * w.sin(), p * w.cos() - ns * (1.0 - p * p));
            let r = 1f64.min(x.hypot(y)) * M as f64;
            let s = inverse(x.atan2(y));
            let g = (r.floor() as usize).min(M - 1);
            let f = r - g as f64;
            for c in 0..3 {
                self.p[i * 3 + c] = at(g, s, c) * (1.0 - f) + at(g + 1, s, c) * f;
            }
        }
        let d = sub(at3(&self.p, 0), at3(&q, 0));
        self.fr.tip_shift = dot(d, self.fr.e2) / (self.i.r * self.i.u.sqrt());
    }
}

/// Strength that is left in every strand: the most loaded ones (95th percentile and above) lose the share w.
pub fn weaken(t: &Topo, load: &[f64]) -> Vec<f64> {
    let mut q = load.to_vec();
    for _ in 0..4 {
        let (mut a, mut c) = (vec![0.0; t.fr], vec![0.0; t.fr]);
        for &[i, j] in &t.edges {
            let (i, j) = (i as usize, j as usize);
            if i < t.fr && j < t.fr {
                a[i] += q[j];
                a[j] += q[i];
                c[i] += 1.0;
                c[j] += 1.0;
            }
        }
        for i in 0..t.fr {
            q[i] = 0.5 * q[i] + 0.5 * a[i] / c[i];
        }
    }
    let mut s = q.clone();
    s.sort_by(f64::total_cmp);
    let m = s[(0.95 * t.fr as f64) as usize];
    let m = if m == 0.0 { 1.0 } else { m };
    q.iter().map(|v| (v / m).min(1.0)).collect()
}
