//! Contact of the two sides at the middle of the body, when it lies or leans sideways.

use crate::topo::Topo;

const GY: usize = 96;
const GZ: usize = 120;
const GC: f64 = 0.75;
const FAR: f64 = 1e3;

/// Smallest distance from the middle, as a map over height and depth.
pub struct Map(Vec<f64>);

impl Map {
    pub fn new() -> Self {
        Map(vec![FAR; GY * GZ])
    }

    fn fill(&mut self, t: &Topo, p: &[f64]) {
        let g = &mut self.0;
        g.fill(FAR);
        for &[i, j, k] in &t.tris {
            let (i, j, k) = (i as usize * 3, j as usize * 3, k as usize * 3);
            if p[i].min(p[j]).min(p[k]) > 14.0 {
                continue;
            }
            let at = |i: usize| (p[i + 1] / GC + 28.0, p[i + 2] / GC + 60.0);
            let ((ay, az), (by, bz), (cy, cz)) = (at(i), at(j), at(k));
            let d = (by - ay) * (cz - az) - (cy - ay) * (bz - az);
            if d.abs() < 1e-9 {
                continue;
            }
            let span = |a: f64, b: f64, c: f64, n: usize| (a.min(b).min(c).ceil().max(0.0) as i64, a.max(b).max(c).floor().min(n as f64 - 1.0) as i64);
            let ((y0, y1), (z0, z1)) = (span(ay, by, cy, GY), span(az, bz, cz, GZ));
            for y in y0..=y1 {
                for z in z0..=z1 {
                    let (fy, fz) = (y as f64, z as f64);
                    let u = ((fy - ay) * (cz - az) - (cy - ay) * (fz - az)) / d;
                    let v = ((by - ay) * (fz - az) - (fy - ay) * (bz - az)) / d;
                    if u < -1e-6 || v < -1e-6 || u + v > 1.000001 {
                        continue;
                    }
                    let x = p[i] + u * (p[j] - p[i]) + v * (p[k] - p[i]);
                    let q = y as usize * GZ + z as usize;
                    if x < g[q] {
                        g[q] = x;
                    }
                }
            }
        }
    }

    fn at(&self, y: f64, z: f64) -> f64 {
        let (a, b) = (y / GC + 28.0, z / GC + 60.0);
        let (i, j) = (a.floor(), b.floor());
        if !(i >= 0.0 && j >= 0.0 && i < GY as f64 - 1.0 && j < GZ as f64 - 1.0) {
            return FAR;
        }
        let (p, q, n) = (a - i, b - j, i as usize * GZ + j as usize);
        let (a, b, c, d) = (self.0[n], self.0[n + 1], self.0[n + GZ], self.0[n + GZ + 1]);
        if a.max(b).max(c).max(d) > 500.0 {
            return a.min(b).min(c).min(d);
        }
        (1.0 - p) * ((1.0 - q) * a + q * b) + p * ((1.0 - q) * c + q * d)
    }
}

/// Pushes the two sides apart where they meet. Both are given in their own mirrored coordinates.
pub fn touch(t: &Topo, maps: &mut [Map; 2], p: &mut [f64], q: &mut [f64]) {
    maps[0].fill(t, p);
    maps[1].fill(t, q);
    for (x, own, other) in [(p, &maps[0], &maps[1]), (q, &maps[1], &maps[0])] {
        for i in 0..t.fr {
            let (a, y, z) = (x[i * 3], x[i * 3 + 1], x[i * 3 + 2]);
            let o = other.at(y, z);
            if o > 500.0 {
                continue;
            }
            let d = 0.1 - a - o;
            if d > 0.0 && a < own.at(y, z) + 1.0 {
                let slope = |dy: f64, dz: f64| {
                    let (u, v) = (other.at(y + dy, z + dz), other.at(y - dy, z - dz));
                    let s = match (u > 500.0, v > 500.0) {
                        (true, true) => 0.0,
                        (true, false) => (o - v) / 0.75,
                        (false, true) => (u - o) / 0.75,
                        (false, false) => (u - v) / 1.5,
                    };
                    s.min(6.0).max(-6.0)
                };
                let (p, w) = (slope(0.75, 0.0), slope(0.0, 0.75));
                let l = (d / 2.0).min(0.6) / (1.0 + p * p + w * w);
                x[i * 3] += l;
                x[i * 3 + 1] += l * p;
                x[i * 3 + 2] += l * w;
            }
        }
    }
}
