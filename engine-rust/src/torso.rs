//! The trunk: a stack of rounded cross sections. level() is 1 on its surface and larger outside.

use crate::power::{pow, pow_pair};

pub const TN: usize = 520;
pub const Z0: f64 = -95.0;
pub const DZ: f64 = 0.25;

pub struct Torso {
    pub a: [f64; TN], // half width
    pub b: [f64; TN], // half depth
    pub c: [f64; TN], // centre, front to back
    pub p: [f64; TN], // squareness
}

struct Section { a: f64, b: f64, y: f64, p: f64 }

impl Torso {
    #[inline(always)]
    fn section(&self, y: f64, z: f64) -> Section {
        let u = ((z - Z0) / DZ).max(0.0).min((TN - 2) as f64);
        let i = (u as usize).min(TN - 2);
        let (f, e) = (u - i as f64, 1.0 - (u - i as f64));
        Section {
            a: e * self.a[i] + f * self.a[i + 1],
            b: e * self.b[i] + f * self.b[i + 1],
            y: y - e * self.c[i] - f * self.c[i + 1],
            p: e * self.p[i] + f * self.p[i + 1],
        }
    }

    #[inline]
    pub fn level(&self, x: f64, y: f64, z: f64) -> f64 {
        let s = self.section(y, z);
        let (u, v) = (x.abs() / s.a, s.y.abs() / s.b);
        (u.powf(s.p) + v.powf(s.p)).powf(2.0 / s.p)
    }

    /// level() with the faster power
    #[inline(always)]
    pub fn level_quick(&self, x: f64, y: f64, z: f64) -> f64 {
        let s = self.section(y, z);
        let [u, v] = pow_pair([x.abs() / s.a, s.y.abs() / s.b], s.p);
        pow(u + v, 2.0 / s.p)
    }

    /// True when level() is at least 1.02, mostly without any power.
    #[inline(always)]
    fn outside(&self, x: f64, y: f64, z: f64) -> bool {
        let s = self.section(y, z);
        let (u, v, q) = (x.abs() / s.a, s.y.abs() / s.b, s.p - 2.0);
        // For 0 <= q <= 1, u^q >= u / ((1 - q) u + q), from the inequality of the means. The limit 1.02^(p/2) is below 1.0275 up to p = 2.7.
        if (0.0..0.7).contains(&q) && u * u * u / ((1.0 - q) * u + q) + v * v * v / ((1.0 - q) * v + q) > 1.0275 {
            return true;
        }
        let [u, v] = pow_pair([u, v], s.p);
        let h = 0.5 * s.p * 0.019802627296179712; // ln 1.02
        u + v >= 1.0 + h * (1.0 + h / 2.0 * (1.0 + h / 3.0 * (1.0 + h / 4.0 * (1.0 + h / 5.0 * (1.0 + h / 6.0)))))
    }

    pub fn gradient<const QUICK: bool>(&self, x: f64, y: f64, z: f64) -> [f64; 3] {
        const H: f64 = 0.03;
        const HZ: f64 = 0.15; // wider up and down, where the sections are a table in steps of 0.25
        let at = |x, y, z| if QUICK { self.level_quick(x, y, z) } else { self.level(x, y, z) };
        [
            (at(x + H, y, z) - at(x - H, y, z)) / (2.0 * H),
            (at(x, y + H, z) - at(x, y - H, z)) / (2.0 * H),
            (at(x, y, z + HZ) - at(x, y, z - HZ)) / 0.3,
        ]
    }

    /// Front of the chest at this place.
    pub fn front(&self, x: f64, z: f64) -> f64 {
        let s = self.section(0.0, z);
        -s.y + s.b * (1.0 - (x.abs() / s.a).min(1.0).powf(s.p)).powf(1.0 / s.p)
    }

    /// Moves a point to where level() has the given value.
    pub fn project(&self, p: &mut [f64; 3], level: f64, times: usize) {
        for _ in 0..times {
            let g = self.gradient::<false>(p[0], p[1], p[2]);
            let q = (level - self.level(p[0], p[1], p[2])) / (g[0] * g[0] + g[1] * g[1] + g[2] * g[2]);
            for c in 0..3 {
                p[c] += q * g[c];
            }
        }
    }

    /// Moves a point that is inside the trunk back out, and with `middle` also one across the middle of the body.
    #[inline(always)]
    pub fn push<const QUICK: bool>(&self, p: &mut [f64], middle: bool) {
        if middle && p[0] < 0.05 {
            p[0] = 0.05;
        }
        let (x, y, z) = (p[0], p[1], p[2]);
        if y > 32.0 || (QUICK && self.outside(x, y, z)) {
            return;
        }
        let e = if QUICK { self.level_quick(x, y, z) } else { self.level(x, y, z) };
        if e >= 1.02 {
            return;
        }
        let g = self.gradient::<QUICK>(x, y, z);
        let k = (1.02 - e) / (g[0] * g[0] + g[1] * g[1] + g[2] * g[2]);
        for c in 0..3 {
            p[c] += k * g[c];
        }
    }

    /// Puts a point on the chest wall.
    pub fn settle<const QUICK: bool>(&self, p: &mut [f64]) {
        for _ in 0..5 {
            let (x, y, z) = (p[0], p[1], p[2]);
            let e = if QUICK { self.level_quick(x, y, z) } else { self.level(x, y, z) };
            if QUICK && (1.02 - e).abs() < 1e-12 {
                return;
            }
            let g = self.gradient::<QUICK>(x, y, z);
            let q = (1.02 - e) / (g[0] * g[0] + g[1] * g[1] + g[2] * g[2]);
            for c in 0..3 {
                p[c] += q * g[c];
            }
        }
    }
}
