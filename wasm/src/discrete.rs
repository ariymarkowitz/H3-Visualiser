//! Looks for proof that a group isn't discrete.
//!
//! Jørgensen's inequality: if A and B generate a discrete group that isn't
//! elementary, then |tr²A - 4| + |tr[A, B] - 2| >= 1. So a pair of elements that
//! breaks it is a proof, as long as they don't generate an elementary group. If
//! |tr²A - 4| < 1 and A isn't the identity, that can only happen in these ways:
//!
//! - A and B have a common fixed point on the sphere. Then tr[A, B] = 2.
//! - B swaps the fixed points of A. Then BAB⁻¹ = A⁻¹.
//! - A and B are rotations that fix a common point inside the ball. As A has order
//!   more than 6 and the cases above are excluded, the group they generate is not
//!   one of the finite rotation groups, so it isn't discrete anyway.
//!
//! A rotation of infinite order is also proof. So are two translations along the same axis
//! with lengths that aren't multiples of a common length, or the same for parabolics.
//!
//! The inequality says nothing about elements with a common fixed point. But if they have
//! only one, their commutator is a translation fixing it. If one of them scales the
//! translations, its powers take that one to ones as short as you like. If it turns them,
//! they are a lattice in the plane, or on a line, with that symmetry. So in a discrete group
//! each element is parabolic, or a rotation of order 2, 3, 4 or 6: tr² is 0, 1, 2, 3 or 4.
//!
//! Rounding error can look like either, as discrete groups have plenty of parabolic
//! elements and of words that cancel to the identity. So every element comes with a
//! bound on its error, and must be proof even with that much error.

use crate::math::*;
use std::f64::consts::PI;

/// How far below 1 the inequality must fall, and how far the pair must be from
/// generating an elementary group, on top of the bound on the error.
const MARGIN: f64 = 1e-6;
/// The largest product of the displacements (as cosh) of a pair to test. The error
/// in the commutator of a longer pair would be too large anyway.
const MAX_COSH: f64 = 1e7;
/// Rotations of higher order than this are taken to have infinite order.
const MAX_ORDER: usize = 1000;
/// The longest words to try as A and as B.
pub const LONG: usize = 7;
const SHORT: usize = 3;
/// The longest to try as A if there is no need for a proof, but only to skip looking for a domain when there
/// clearly isn't one. Trying longer ones takes more time than it saves.
pub const QUICK: usize = 4;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Proof {
    /// A pair of elements breaks Jørgensen's inequality.
    Jorgensen,
    /// A rotation has infinite order.
    Rotation,
    /// Two translations have no common divisor.
    Translations,
    /// Two elements have one common fixed point, and one of them can't in a discrete group.
    FixedPoint,
}

fn is_infinite_rotation(g: &Approx) -> bool {
    let tr = g.m.trace();
    if !(g.err < 1e-11) || tr.im.abs() > 1e-10 || tr.re.abs() > 2.0 - 1e-9 {
        return false;
    }
    let turn = (tr.re / 2.0).acos() / PI;
    (1..=MAX_ORDER).all(|q| {
        let x = turn * q as f64;
        (x - x.round()).abs() > 1e-7
    })
}

/// Whether two numbers are not multiples of a common one. If that would be less than a
/// millionth of the larger one, there is taken to be none.
fn has_no_common_divisor(a: f64, b: f64) -> bool {
    let (mut a, mut b) = (a.abs().max(b.abs()), a.abs().min(b.abs()));
    let (small, zero) = (1e-6 * a, 1e-9 * a);
    // Written so that NaN gives false.
    while b > small {
        (a, b) = (b, (a - (a / b).round() * b).abs());
    }
    b > zero
}

/// Whether the elements move points along the same axis, or along the same line if they are
/// parabolic, by distances with no common divisor. Then products of their powers move
/// points by as little as you like.
fn has_dense_translations(a: &Approx, b: &Approx) -> bool {
    let (p, q) = (a.m.limit_points(), b.m.limit_points());
    let same = |s: &Spinor, t: &Spinor| (s[0] * t[1] - s[1] * t[0]).norm_sq() < 1e-18;
    if !(a.err < 1e-11 && b.err < 1e-11) || p.len() != q.len() {
        return false;
    }
    match p[..] {
        [s, _] if p.iter().all(|s| q.iter().any(|t| same(s, t))) => {
            // How much a fixed point is scaled gives the length.
            let size = |s: Spinor| s[0].norm_sq() + s[1].norm_sq();
            let length = |m: &M| (size(m.apply(s)) / size(s)).ln();
            has_no_common_divisor(length(&a.m), length(&b.m))
        }
        [_] => {
            // ±1 plus a part proportional to the translation. These are multiples of each other
            // if the fixed points are the same.
            let part = |m: &M| {
                let (sign, one) = (c(m.trace().re.signum(), 0.0), c(1.0, 0.0));
                [m.0[0] * sign - one, m.0[1] * sign, m.0[2] * sign, m.0[3] * sign - one]
            };
            let (x, y) = (part(&a.m), part(&b.m));
            let k = (0..4).max_by(|&i, &j| x[i].norm_sq().total_cmp(&x[j].norm_sq())).unwrap();
            let ratio = y[k] * x[k].conj() * c(1.0 / x[k].norm_sq(), 0.0);
            let multiple = (0..4).all(|i| (y[i] - x[i] * ratio).norm_sq() < 1e-20 * y[k].norm_sq());
            multiple && ratio.im.abs() < 1e-9 * ratio.re.abs() && has_no_common_divisor(ratio.re, 1.0)
        }
        _ => false,
    }
}

/// Looks for a proof in translations with no common divisor.
pub fn find_dense_translations(gens: &[Approx]) -> Option<Proof> {
    gens.iter().any(|a| gens.iter().any(|b| has_dense_translations(a, b))).then_some(Proof::Translations)
}

/// Whether the pair breaks the inequality by more than the error in them allows.
/// (Written so that NaN never does.)
pub fn breaks_jorgensen(a: &Approx, b: &Approx) -> bool {
    let first = a.m.disc().norm_sq().sqrt();
    if !(first < 1.0 - MARGIN && a.cosh() * b.cosh() <= MAX_COSH) {
        return false;
    }
    let conjugate = b.mul(&a.inv()).mul(&b.inv());
    let commutator = a.mul(&conjugate);
    let second = (commutator.m.trace() - c(2.0, 0.0)).norm_sq().sqrt();
    // An error in a matrix is at most √2 times larger in its trace, and the trace of
    // A is less than √5.
    let (first_err, second_err) = (7.0 * a.err, 2.0 * commutator.err);
    second > MARGIN + second_err
        && first + second + first_err + second_err < 1.0 - MARGIN
        && !conjugate.m.same(&a.m, MARGIN.sqrt() + a.err + conjugate.err)
}

/// Whether the pair looks like it breaks the inequality, going by the matrices alone.
pub fn seems_to_break_jorgensen(a: &M, b: &M) -> bool {
    let exact = |m: &M| Approx { m: *m, err: 0.0 };
    breaks_jorgensen(&exact(a), &exact(b))
}

/// The product of the letters of a word, with a bound on the error that is much smaller than
/// from multiplying `Approx`s. That supposes that the errors grow with every factor. Here,
/// the error made at each letter is multiplied by the size of the product of the letters
/// before it, and of those after it.
pub fn product(letters: &[M], word: &[u8]) -> Approx {
    let mut after = vec![1.0; word.len()];
    let mut m = M::ID;
    for (i, &x) in word.iter().enumerate().rev() {
        after[i] = m.size();
        m = letters[x as usize].mul(&m);
    }
    let mut m = M::ID;
    let mut err = 0.0;
    for (&x, after) in word.iter().zip(after) {
        let g = &letters[x as usize];
        // Once for the rounding of the letter itself, and once for the product.
        err += 8.0 * f64::EPSILON * m.size() * g.size() * after;
        m = m.mul(g);
    }
    // To make up for the sizes being rounded, and for products of errors.
    Approx { m, err: if err < 1e-3 { 2.0 * err } else { f64::INFINITY } }
}

/// Whether the elements have just one common fixed point, and the first is of a kind that
/// can't have that in a discrete group.
fn scales_or_turns_translations(a: &Approx, b: &Approx) -> bool {
    let commutator = a.mul(b).mul(&a.inv()).mul(&b.inv());
    let trace = a.m.trace();
    let size = |z: C| z.norm_sq().sqrt();
    // Scaling by 1 + x only changes tr² by x², so parabolics are held to a smaller margin.
    let allowed = |k: usize| {
        let margin = if k == 4 { 1e-6 * MARGIN } else { MARGIN };
        size(trace * trace - c(k as f64, 0.0)) <= margin + 4.0 * a.err * (size(trace) + a.err)
    };
    commutator.err < 1e-9
        && size(commutator.m.trace() - c(2.0, 0.0)) <= 2.0 * commutator.err
        && !commutator.m.is_identity(MARGIN + commutator.err)
        && !(0..=4).any(allowed)
}

/// The words up to a length in the generators, which should include inverses.
fn words(gens: &[Approx], longest: usize) -> Vec<Approx> {
    let mut words: Vec<(Approx, usize)> = gens.iter().enumerate().map(|(i, g)| (*g, i)).collect();
    let undoes = |i: usize, j: usize| gens[i].m.inv().same(&gens[j].m, 1e-9);
    let mut start = 0;
    for _ in 2..=longest {
        let end = words.len();
        for i in start..end {
            let (word, last) = words[i];
            for (j, g) in gens.iter().enumerate() {
                if !undoes(last, j) {
                    words.push((word.mul(g), j));
                }
            }
        }
        start = end;
    }
    words.into_iter().map(|w| w.0).collect()
}

/// Looks for a proof using the elements given, each paired with short words.
pub fn find_proof(gens: &[Approx], elements: &[Approx]) -> Option<Proof> {
    if elements.iter().any(is_infinite_rotation) {
        return Some(Proof::Rotation);
    }
    let short = words(gens, SHORT);
    elements.iter().any(|a| short.iter().any(|b| breaks_jorgensen(a, b))).then_some(Proof::Jorgensen)
}

/// Looks for a proof using words in the generators up to this long.
pub fn find_proof_in_words(gens: &[Approx], longest: usize) -> Option<Proof> {
    if gens.iter().any(|a| gens.iter().any(|b| scales_or_turns_translations(a, b))) {
        return Some(Proof::FixedPoint);
    }
    find_proof(gens, &words(gens, longest))
}
