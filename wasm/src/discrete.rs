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
//! A rotation of infinite order is also proof.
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
const LONG: usize = 7;
const SHORT: usize = 3;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Proof {
    /// A pair of elements breaks Jørgensen's inequality.
    Jorgensen,
    /// A rotation has infinite order.
    Rotation,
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

/// Looks for a proof using words in the generators.
pub fn find_proof_in_words(gens: &[Approx]) -> Option<Proof> {
    find_proof(gens, &words(gens, LONG))
}
