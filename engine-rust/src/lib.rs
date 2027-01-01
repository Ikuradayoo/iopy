//! Calculation engine of the chest model for WebAssembly. Lengths in cm, forces in gram-force, motion in seconds.
//!
//! Use from the page (see bridge.js): write the 39 inputs to buffer(INPUT), call shape(), then begin() and run() until
//! nothing is left, and read the buffers. One calculation at a time, on one thread.

mod motion;
mod pair;
mod power;
mod shape;
mod sim;
mod topo;
mod torso;

use motion::{Motion, Swing, REST};
use pair::Map;
use shape::{Shape, FRAME, INPUTS};
use sim::{Sim, SCALARS};
use topo::Topo;
use torso::{Torso, TN};

const WEIGHTLESS: usize = 900;
const GRAVITY: usize = 2400;

struct Engine {
    topo: Topo,
    torso: Box<Torso>,
    shape: Shape,
    sims: [Sim; 2],
    maps: [Map; 2],
    motion: Option<Motion>,
    swing: Option<Swing>,
    both: bool,
    start: Vec<f64>, // balance with gravity, where every walk or run begins
    start2: Vec<f64>, // the same of the other side
    twins: bool,     // both sides are still equal while the body is being turned
    load: Vec<f64>,
    stretch: Vec<f64>,
    share: Vec<f64>, // loss of every strand, 0..1
    left: Vec<f64>,  // what is left of its strength
    weak: bool,
    longer: bool,
}

static mut ENGINE: Option<Engine> = None;

// WebAssembly runs these calls one after another on a single thread.
#[allow(static_mut_refs)]
fn engine() -> &'static mut Engine {
    unsafe {
        ENGINE.get_or_insert_with(|| {
            let t = Topo::new();
            let (fr, ne) = (t.fr, t.edges.len());
            Engine {
                shape: Shape::new(&t), sims: [Sim::new(&t), Sim::new(&t)], maps: [Map::new(), Map::new()], motion: None, swing: None, both: false, start: vec![0.0; t.nn * 3], start2: vec![0.0; t.nn * 3], twins: true,
                torso: Box::new(Torso { a: [1.0; TN], b: [1.0; TN], c: [0.0; TN], p: [2.0; TN] }),
                load: vec![0.0; fr], stretch: vec![0.0; ne], share: vec![0.0; fr], left: vec![1.0; fr], weak: false, longer: false, topo: t,
            }
        })
    }
}

/// Buffers by number. 0..=19 are the prepared values of the first side, in the order of the test in tests/check-prepare.mjs.
fn slot(id: u32) -> (*mut f64, usize) {
    let Engine { torso, shape: h, sims: [s, other], motion, swing, load, stretch, share, left, .. } = engine();
    let none: &mut [f64] = &mut [];
    let v: &mut [f64] = match id {
        0 => &mut s.p, 1 => &mut s.r0, 2 => &mut s.pb, 3 => &mut s.an, 4 => &mut s.kt, 5 => &mut s.aw, 6 => &mut s.tax, 7 => &mut s.mk,
        8 => &mut s.kq, 9 => &mut s.dg, 10 => &mut s.vs, 11 => &mut s.lw, 12 => &mut s.la0, 13 => &mut s.l, 14 => &mut s.w, 15 => &mut s.ra,
        16 => &mut torso.a, 17 => &mut torso.b, 18 => &mut torso.c, 19 => &mut torso.p,
        20 => return (&mut s.sc as *mut _ as *mut f64, SCALARS),
        21 => return (&mut h.i as *mut _ as *mut f64, INPUTS),
        22 => return (&mut h.fr as *mut _ as *mut f64, FRAME),
        23 => &mut h.p, 24 => &mut h.z, 25 => &mut s.hs, 26 => &mut other.p,
        27 => load, 28 => stretch, 29 => share, 30 => left,
        31 => motion.as_mut().map_or(none, |m| &mut m.e0),
        32 => motion.as_mut().map_or(none, |m| &mut m.e1),
        33 => motion.as_mut().map_or(none, |m| &mut m.f1),
        34 => motion.as_mut().map_or(none, |m| &mut m.track),
        35 => &mut other.pb,
        36 => swing.as_mut().map_or(none, |w| &mut w.trunk),
        _ => none,
    };
    (v.as_mut_ptr(), v.len())
}

#[no_mangle]
pub extern "C" fn buffer(id: u32) -> *mut f64 { slot(id).0 }

#[no_mangle]
pub extern "C" fn buffer_len(id: u32) -> usize { slot(id).1 }

/// Recorded shapes of the last stride, 32 bits.
#[no_mangle]
pub extern "C" fn frames() -> *const f32 { engine().motion.as_ref().map_or(core::ptr::null(), |m| m.frames.as_ptr()) }

#[no_mangle]
pub extern "C" fn frames_len() -> usize { engine().motion.as_ref().map_or(0, |m| m.frames.len()) }

/// Trunk and starting shape for the inputs. load, stretch: whether these buffers are filled in.
#[no_mangle]
pub extern "C" fn shape(load: u32, stretch: u32) {
    let e = engine();
    e.motion = None;
    e.shape.build(&e.topo, &mut e.torso);
    let w = e.shape.i.E / 100.0;
    e.weak = load != 0 && w > 0.0;
    e.longer = stretch != 0 && e.shape.i.O > 0.0;
    if load != 0 {
        e.share = shape::weaken(&e.topo, &e.load);
        e.left = e.share.iter().map(|v| 1.0 - w * v).collect();
    }
}

/// Starts a calculation: 0 weightless, 1 with gravity (both sides when the body is tilted sideways).
#[no_mangle]
pub extern "C" fn begin(gravity: u32) {
    let e = engine();
    let (th, ph) = (e.shape.i.p.to_radians(), e.shape.i.q.to_radians());
    e.both = gravity != 0 && e.shape.i.q != 0.0;
    let (left, stretch) = (e.weak.then_some(&e.left[..]), e.longer.then_some(&e.stretch[..]));
    for (s, m) in e.sims.iter_mut().zip([1.0, -1.0]) {
        if gravity == 0 {
            s.prepare(&e.topo, &e.torso, &e.shape, 0.0, WEIGHTLESS, [0.0, 0.0, -1.0], true, None, left, stretch);
        } else {
            s.prepare(&e.topo, &e.torso, &e.shape, 1.0, GRAVITY, [m * ph.sin(), th.sin() * ph.cos(), -th.cos() * ph.cos()], !e.both, None, left, stretch);
        }
        if !e.both {
            break;
        }
    }
}

/// Starts a walk (0) or run (1) from the last calculation with gravity. damping: 1/s.
#[no_mangle]
pub extern "C" fn begin_motion(run: u32, damping: f64) {
    let e = engine();
    let (left, stretch) = (e.weak.then_some(&e.left[..]), e.longer.then_some(&e.stretch[..]));
    e.both = false;
    e.sims[0].prepare(&e.topo, &e.torso, &e.shape, 1.0, REST, [0.0, 0.0, -1.0], true, Some(&e.start), left, stretch);
    e.motion = Some(Motion::new(&e.topo, &e.torso, &e.shape, run != 0, damping));
}

/// Goes on for up to `rounds` rounds and returns how many are left.
#[no_mangle]
pub extern "C" fn run(rounds: usize) -> usize {
    let Engine { topo: t, torso: b, sims, maps, motion, both, start, start2, .. } = engine();
    let [s, other] = sims;
    if *both {
        let mut left = 1;
        for _ in 0..rounds {
            left = s.run(t, b, 1, true);
            other.run(t, b, 1, true);
            pair::touch(t, maps, &mut s.p, &mut other.p);
            if left == 0 {
                for _ in 0..4 {
                    pair::touch(t, maps, &mut s.p, &mut other.p);
                }
                start.copy_from_slice(&s.p);
                start2.copy_from_slice(&other.p);
                break;
            }
        }
        return left;
    }
    let Some(m) = motion else {
        let left = s.run(t, b, rounds, true);
        if left == 0 && s.sc.g > 0.0 {
            start.copy_from_slice(&s.p);
            start2.copy_from_slice(&s.p);
        }
        return left;
    };
    let end = REST + m.steps;
    for _ in 0..rounds {
        if s.k < REST {
            s.run(t, b, 1, true);
        } else if s.k < end {
            m.step(t, b, s);
            s.k += 1;
        }
    }
    end - s.k
}

/// Gets ready to follow the body while it is turned by hand: goes on from the last shape with gravity.
#[no_mangle]
pub extern "C" fn begin_turn() {
    let e = engine();
    e.motion = None;
    e.twins = e.start == e.start2;
    let (left, stretch) = (e.weak.then_some(&e.left[..]), e.longer.then_some(&e.stretch[..]));
    for (s, from) in e.sims.iter_mut().zip([&e.start, &e.start2]) {
        // so many rounds that the last ones, which are special, are never reached
        // (prepared from the weightless shape, like solve(), so that both end in the same balance)
        s.prepare(&e.topo, &e.torso, &e.shape, 1.0, 1 << 30, [0.0, 0.0, -1.0], true, None, left, stretch);
        s.p.copy_from_slice(from);
        s.sc.ramp = 0.0;
    }
}

/// Some rounds with the body at these angles (degrees). The shape runs after the movement; it is not the finished balance.
#[no_mangle]
pub extern "C" fn turn(forward: f64, side: f64, rounds: usize) {
    let Engine { topo: t, torso: b, sims, maps, twins, start, start2, .. } = engine();
    let (th, ph) = (forward.to_radians(), side.to_radians());
    let [s, other] = sims;
    *twins &= side == 0.0;
    for (s, m) in [(&mut *s, 1.0), (&mut *other, -1.0)] {
        s.sc.d = [m * ph.sin(), th.sin() * ph.cos(), -th.cos() * ph.cos()];
        s.sc.middle = if side == 0.0 { 1.0 } else { 0.0 };
    }
    for _ in 0..rounds {
        s.run(t, b, 1, true);
        if !*twins {
            other.run(t, b, 1, true);
            if side != 0.0 {
                pair::touch(t, maps, &mut s.p, &mut other.p);
            }
        }
    }
    if *twins {
        other.p.copy_from_slice(&s.p);
    }
    // the next turn goes on from here, also when the exact calculation in between is not finished
    if s.p.iter().chain(&other.p).all(|v| v.is_finite()) {
        start.copy_from_slice(&s.p);
        start2.copy_from_slice(&other.p);
    }
}

/// The body is going to be moved by hand in the position of the inputs. Write the two sides of its balance to buffers 0 and 26
/// after this call, then call hold().
#[no_mangle]
pub extern "C" fn begin_swing() {
    let e = engine();
    e.motion = None;
    let (th, ph, side) = (e.shape.i.p.to_radians(), e.shape.i.q.to_radians(), e.shape.i.q != 0.0);
    let (left, stretch) = (e.weak.then_some(&e.left[..]), e.longer.then_some(&e.stretch[..]));
    for (s, m) in e.sims.iter_mut().zip([1.0, -1.0]) {
        s.prepare(&e.topo, &e.torso, &e.shape, 1.0, 1 << 30, [m * ph.sin(), th.sin() * ph.cos(), -th.cos() * ph.cos()], !side, None, left, stretch);
        s.sc.ramp = 0.0;
    }
}

/// damping: 1/s; dt: seconds per step.
#[no_mangle]
pub extern "C" fn hold(damping: f64, dt: f64) {
    let e = engine();
    e.swing = Some(Swing::new(&e.topo, &e.torso, &mut e.sims, damping, dt));
}

/// Goes on for some steps while the hand pulls the trunk to this place (cm, in the frame of the body).
/// Its real place, speed and acceleration are in buffer 36.
#[no_mangle]
pub extern "C" fn swing(x: f64, y: f64, z: f64, steps: usize) {
    let Engine { topo: t, torso: b, sims, maps, swing, shape, .. } = engine();
    let Some(w) = swing else { return };
    for _ in 0..steps {
        w.step(t, b, sims, maps, [x, y, z], shape.i.q != 0.0);
    }
}

/// The inputs were changed while the page is being used: builds the new starting shape, moves the present one along with it
/// and gets ready for turn(). load, stretch: as in shape().
#[no_mangle]
pub extern "C" fn follow(load: u32, stretch: u32) {
    let old = engine().shape.p.clone();
    shape(load, stretch);
    let e = engine();
    for i in 0..old.len() {
        let d = e.shape.p[i] - old[i];
        e.start[i] += d;
        e.start2[i] += d;
    }
    begin_turn();
}

/// Edges (kind 0) and triangles (kind 1) as point numbers, to compare the grid with the JS version.
#[no_mangle]
pub extern "C" fn grid(kind: u32) -> *const u32 {
    let t = &engine().topo;
    if kind == 0 { t.edges.as_ptr().cast() } else { t.tris.as_ptr().cast() }
}

#[no_mangle]
pub extern "C" fn grid_len(kind: u32) -> usize {
    let t = &engine().topo;
    if kind == 0 { t.edges.len() * 2 } else { t.tris.len() * 3 }
}
