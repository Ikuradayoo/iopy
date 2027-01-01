//! The grid: rings of points around the tip, triangles and edges. Same order as the JS version.

pub const M: usize = 22; // rings of the breast
pub const JM: usize = 66; // points on a full ring
pub const MX: usize = M + 8; // outermost ring of the surrounding skin

pub struct Topo {
    pub cn: [usize; MX + 1], // points on each ring
    pub st: [usize; MX + 1], // first point of each ring
    pub tris: Vec<[u32; 3]>,
    pub edges: Vec<[u32; 2]>,
    pub degree: Vec<f64>, // edges at each point
    pub sides: Vec<[i32; 2]>, // triangles at each edge, -1 when there is only one
    pub nn: usize,        // all points
    pub fr: usize,        // first point of the base rim
    pub nb: usize,        // first point of the surrounding skin
    pub fx: usize,        // first point of the outermost (fixed) ring
}

impl Topo {
    pub fn new() -> Self {
        let (mut cn, mut st) = ([1usize; MX + 1], [0usize; MX + 1]);
        let mut nn = 1;
        for i in 1..=MX {
            st[i] = nn;
            cn[i] = (6 * i).min(JM);
            nn += cn[i];
        }
        let mut tris: Vec<[u32; 3]> = (0..6).map(|j| [0, 1 + j, 1 + (j + 1) % 6]).collect();
        for i in 1..MX {
            let (n, m, mut p, mut q) = (cn[i], cn[i + 1], 0, 0);
            while p < n || q < m {
                let (u, v) = (st[i] + p % n, st[i + 1] + q % m);
                let slack = if i % 2 == 1 { 0.0 } else { 1e-9 };
                if p >= n || (q < m && (q + 1) as f64 / m as f64 <= (p + 1) as f64 / n as f64 + slack) {
                    tris.push([u as u32, v as u32, (st[i + 1] + (q + 1) % m) as u32]);
                    q += 1;
                } else {
                    tris.push([u as u32, v as u32, (st[i] + (p + 1) % n) as u32]);
                    p += 1;
                }
            }
        }
        // edges in the order in which the triangles first use them
        let (mut edges, mut sides, mut seen) = (Vec::<[u32; 2]>::new(), Vec::<[i32; 2]>::new(), vec![Vec::<(u32, usize)>::new(); nn]);
        let mut degree = vec![0.0; nn];
        for (k, t) in tris.iter().enumerate() {
            for (u, v) in [(0, 1), (1, 2), (2, 0)] {
                let (x, y) = (t[u].min(t[v]), t[u].max(t[v]));
                if let Some(&(_, e)) = seen[x as usize].iter().find(|q| q.0 == y) {
                    sides[e][1] = k as i32;
                } else {
                    seen[x as usize].push((y, edges.len()));
                    edges.push([x, y]);
                    sides.push([k as i32, -1]);
                    degree[x as usize] += 1.0;
                    degree[y as usize] += 1.0;
                }
            }
        }
        let (fr, nb, fx) = (st[M], st[M] + JM, st[MX]);
        Topo { cn, st, tris, edges, degree, sides, nn, fr, nb, fx }
    }

    /// ring of every point
    pub fn rings(&self) -> Vec<usize> {
        (0..=MX).flat_map(|i| core::iter::repeat(i).take(self.cn[i])).collect()
    }

    /// place of every point on its ring, 0..1
    pub fn shares(&self) -> Vec<f64> {
        (0..=MX).flat_map(|i| (0..self.cn[i]).map(move |j| j as f64 / self.cn[i] as f64)).collect()
    }
}
