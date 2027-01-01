//! Walking and running: the trunk moves, the tissue follows with its mass and damping. Mirrors mkDy() and the second half of sim().

use crate::shape::Shape;
use crate::sim::{ring_waves, wave_table, Sim};
use crate::topo::{Topo, MX};
use crate::torso::Torso;
use core::f64::consts::PI;

pub const REST: usize = 300; // rounds at rest before the motion starts
const DT: f64 = 7e-4; // s
const FRAMES: usize = 36;

/// f: steps per second; b: share of contact with the ground; z, x, y: half of the movement up, sideways, forward (cm);
/// tw, ro, pt: half of the twist, side tilt and forward tilt (degrees).
struct Gait { f: f64, b: f64, z: f64, x: f64, y: f64, tw: f64, ro: f64, pt: f64 }
const WALK: Gait = Gait { f: 2.0, b: 0.0, z: 1.9, x: 2.4, y: 0.65, tw: 3.5, ro: 1.55, pt: 1.95 };
const RUN: Gait = Gait { f: 2.8, b: 0.7, z: 0.0, x: 1.25, y: 0.6, tw: 8.0, ro: 3.2, pt: 1.5 };

pub struct Motion {
    gait: &'static Gait,
    damping: f64,
    pub steps: usize,
    every: usize,
    from: f64, // recording starts with the last stride
    arm: [f64; 3],
    time: f64,
    count: usize,
    ps: Vec<f64>,
    fs: Vec<f64>,
    v: Vec<f64>,
    old: Vec<f64>,
    mass: Vec<f64>,
    hold: Vec<f64>,
    waves: Vec<Vec<[f64; 8]>>,
    pub e0: Vec<f64>,
    pub e1: Vec<f64>,
    pub f1: Vec<f64>,
    pub track: Vec<f64>,
    pub frames: Vec<f32>,
}

impl Motion {
    pub fn new(t: &Topo, b: &Torso, sh: &Shape, run: bool, damping: f64) -> Self {
        let gait = if run { &RUN } else { &WALK };
        let (strides, stride) = (if run { 3.0 } else { 2.0 }, 2.0 / gait.f);
        let x0 = sh.i.d / 2.0;
        let z = |n: usize| vec![0.0; n];
        Motion {
            gait, damping,
            steps: (strides * stride / DT).round() as usize,
            every: ((stride / FRAMES as f64 / DT).round() as usize).max(1),
            from: (strides - 1.0) * stride,
            arm: [x0, b.front(x0, 0.0) + 4.0, 25.0 * sh.fr.ls - sh.fr.nz * sh.fr.ls],
            time: 0.0, count: 0,
            ps: z(t.nn * 3), fs: z(t.nn * 3), v: z(t.nn * 3), old: z(t.nn * 3), mass: z(t.nn), hold: z(t.nn),
            waves: wave_table(),
            e0: z(t.fr), e1: z(t.fr), f1: z(t.fr), track: vec![], frames: vec![],
        }
    }

    /// Acceleration of the trunk in its own frame, with the change of gravity by its tilt (cm/s2).
    fn pull(&self, t: f64) -> [f64; 3] {
        let m = self.gait;
        let w = 2.0 * PI * m.f;
        let (h, rad) = (w / 2.0, PI / 180.0);
        let ro = m.ro * rad * (h * t).sin();
        let tw = m.tw * rad * (h * t + PI / 2.0).sin();
        let pt = m.pt * rad * (w * t).sin();
        let phase = (t * m.f).rem_euclid(1.0);
        let up = if m.b > 0.0 {
            981.0 * (if phase < m.b { PI / 2.0 / m.b * (PI * phase / m.b).sin() } else { 0.0 } - 1.0)
        } else {
            -m.z * w * w * (w * t).cos()
        };
        let (a, b, c) = (-h * h * tw, -h * h * ro, -w * w * pt);
        let [rx, ry, rz] = self.arm;
        let soft = (t / 0.25).min(1.0);
        [
            (-h * h * (m.x * (h * t).sin()) + (-a * ry + b * rz) - 981.0 * ro.sin()) * soft,
            (-w * w * (m.y * (w * t).sin()) + (a * rx + c * rz) - 981.0 * pt.sin()) * soft,
            (up + (-b * rx - c * ry)) * soft,
        ]
    }

    /// One step. sim.k counts on from the rounds at rest; its first step only notes the balance to start from.
    pub fn step(&mut self, t: &Topo, b: &Torso, s: &mut Sim) {
        let (k, first, f3) = (s.k, s.k == REST, t.fx * 3);
        if !first {
            self.time += DT;
            let a = self.pull(self.time);
            s.sc.d = [-a[0] / 981.0, -a[1] / 981.0, -1.0 - a[2] / 981.0];
        }
        s.forces(t);
        if s.sc.kgl > 0.0 {
            for i in 0..t.fr {
                let e = s.strain[i];
                if first {
                    self.e0[i] = e;
                } else if self.time >= self.from {
                    self.e1[i] = self.e1[i].max(e);
                    self.f1[i] = self.f1[i].max(s.sc.kgl * s.lw[i] * e);
                }
            }
        }
        if first {
            self.ps.copy_from_slice(&s.p);
            self.fs.copy_from_slice(&s.f);
            for i in 0..t.nn {
                self.mass[i] = if i < t.fr { 0.621 * s.vs[i] } else { 0.931 * s.tax[i] * s.aw[i] } + 0.15 * s.aw[i];
            }
        }
        self.old.copy_from_slice(&s.p);
        for i in 0..t.fx {
            self.hold[i] = 1.0 / (self.mass[i] / 981.0 + 0.8 * s.s[i] * DT * DT);
        }
        let (mut p, mut q, mut nn) = (0.0, 0.0, 0.0);
        for m in 0..f3 {
            s.f[m] -= self.fs[m];
            let e = self.hold[m / 3];
            p += s.f[m] * s.n[m] * e;
            q += s.n[m] * s.n[m] * e;
            nn += s.n[m] * s.n[m];
        }
        p /= q;
        let v = &mut self.v;
        for m in 0..f3 {
            v[m] += DT * ((s.f[m] - p * s.n[m]) * self.hold[m / 3] - self.damping * v[m]);
        }
        // spread differences between neighbours, and keep only long waves around each ring
        s.q.fill(0.0);
        for &[i, j] in &t.edges {
            let (i, j) = (i as usize * 3, j as usize * 3);
            for c in 0..3 {
                let d = v[j + c] - v[i + c];
                s.q[i + c] += d;
                s.q[j + c] -= d;
            }
        }
        for m in 0..f3 {
            v[m] += 0.05 * s.q[m] / t.degree[m / 3];
        }
        if k % 2 == 0 {
            for i in 3..MX {
                let (n, o) = (t.cn[i], t.st[i] * 3);
                ring_waves(&self.waves[n], &[1.0; 8], &mut v[o..o + n * 3], None);
            }
        }
        for m in 0..f3 {
            s.p[m] += DT * v[m];
        }
        s.slip(t, 1.0);
        if k % 16 == 0 {
            s.follow_wall(t, b);
        }
        s.keep::<true>(t, b, nn, 4);
        if first {
            s.p.copy_from_slice(&self.ps);
            return;
        }
        for m in 0..f3 {
            self.v[m] = ((s.p[m] - self.old[m]) / DT).min(600.0).max(-600.0);
        }
        self.count += 1;
        if self.count % 4 == 0 {
            self.track.extend_from_slice(&[self.time, s.p[0], s.p[1], s.p[2]]);
        }
        if self.time >= self.from - 1e-9 && self.frames.len() < FRAMES * s.p.len() && self.count % self.every == 0 {
            self.frames.extend(s.p.iter().map(|&x| x as f32));
        }
    }
}
