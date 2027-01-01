//! x^p for x >= 0, a little less exact than the standard one (about 1e-15 relative) and several times faster.
//! ln comes from the series of atanh, exp from its Taylor series after taking out the powers of two.

const SQRT_HALF: u64 = 0x3FE6_A09E_667F_3BCD;
const MAGIC: f64 = 6755399441055744.0; // 1.5 * 2^52: adding it leaves a whole number in the low bits
const LN2: f64 = core::f64::consts::LN_2;
const LN2_HI: f64 = 6.93147180369123816490e-01;
const LN2_LO: f64 = 1.90821492927058770002e-10;
const LOG: [f64; 11] = [1.0 / 23.0, 1.0 / 21.0, 1.0 / 19.0, 1.0 / 17.0, 1.0 / 15.0, 1.0 / 13.0, 1.0 / 11.0, 1.0 / 9.0, 1.0 / 7.0, 1.0 / 5.0, 1.0 / 3.0];
const EXP: [f64; 11] = [1.0 / 479001600.0, 1.0 / 39916800.0, 1.0 / 3628800.0, 1.0 / 362880.0, 1.0 / 40320.0, 1.0 / 5040.0, 1.0 / 720.0, 1.0 / 120.0, 1.0 / 24.0, 1.0 / 6.0, 0.5];

#[inline(always)]
pub fn pow(x: f64, p: f64) -> f64 {
    if !(x > 1e-300) {
        return 0.0;
    }
    let b = x.to_bits();
    let t = b.wrapping_sub(SQRT_HALF);
    let e = ((t as i64) >> 52) as f64;
    let m = f64::from_bits(b.wrapping_sub(t & 0xFFF0_0000_0000_0000));
    let f = (m - 1.0) / (m + 1.0);
    let s = f * f;
    let ln = e * LN2 + 2.0 * (f + f * s * LOG.iter().fold(0.0, |a, c| a * s + c));
    let y = (p * ln).max(-700.0);
    let n = (y * (1.0 / LN2) + MAGIC) - MAGIC;
    let r = (y - n * LN2_HI) - n * LN2_LO;
    let v = 1.0 + (r + r * r * EXP.iter().fold(0.0, |a, c| a * r + c));
    f64::from_bits(v.to_bits().wrapping_add(((n as i64) << 52) as u64))
}

/// Two powers at once with the same exponent.
#[cfg(target_feature = "simd128")]
#[inline(always)]
pub fn pow_pair(x: [f64; 2], p: f64) -> [f64; 2] {
    use core::arch::wasm32::*;
    let all = f64x2_splat;
    let x = f64x2(x[0], x[1]);
    let some = f64x2_gt(x, all(1e-300));
    let t = i64x2_sub(x, u64x2_splat(SQRT_HALF));
    let e = f64x2_sub(i64x2_add(i64x2_shr(t, 52), all(MAGIC)), all(MAGIC));
    let m = i64x2_sub(x, v128_and(t, u64x2_splat(0xFFF0_0000_0000_0000)));
    let f = f64x2_div(f64x2_sub(m, all(1.0)), f64x2_add(m, all(1.0)));
    let s = f64x2_mul(f, f);
    let mut a = all(LOG[0]);
    for c in &LOG[1..] {
        a = f64x2_add(f64x2_mul(a, s), all(*c));
    }
    let ln = f64x2_add(f64x2_mul(e, all(LN2)), f64x2_mul(all(2.0), f64x2_add(f, f64x2_mul(f64x2_mul(f, s), a))));
    let y = f64x2_pmax(f64x2_mul(all(p), ln), all(-700.0));
    let w = f64x2_add(f64x2_mul(y, all(1.0 / LN2)), all(MAGIC));
    let n = f64x2_sub(w, all(MAGIC));
    let r = f64x2_sub(f64x2_sub(y, f64x2_mul(n, all(LN2_HI))), f64x2_mul(n, all(LN2_LO)));
    let mut a = all(EXP[0]);
    for c in &EXP[1..] {
        a = f64x2_add(f64x2_mul(a, r), all(*c));
    }
    let v = f64x2_add(all(1.0), f64x2_add(r, f64x2_mul(f64x2_mul(r, r), a)));
    let v = v128_and(i64x2_add(v, i64x2_shl(w, 52)), some);
    [f64x2_extract_lane::<0>(v), f64x2_extract_lane::<1>(v)]
}

#[cfg(not(target_feature = "simd128"))]
#[inline(always)]
pub fn pow_pair(x: [f64; 2], p: f64) -> [f64; 2] {
    [pow(x[0], p), pow(x[1], p)]
}
