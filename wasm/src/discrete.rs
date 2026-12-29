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

use crate::math::*;
use std::f64::consts::PI;

/// How far below 1 the inequality must fall, and how far the pair must be from
/// generating an elementary group. Much more than the rounding error.
const MARGIN: f64 = 1e-6;
/// The largest product of the displacements (as cosh) of a pair to test, which
/// keeps the rounding error of their commutator well under that.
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

fn is_infinite_rotation(m: &M) -> bool {
    let tr = m.trace();
    if tr.im.abs() > 1e-10 || tr.re.abs() > 2.0 - 1e-9 {
        return false;
    }
    let turn = (tr.re / 2.0).acos() / PI;
    (1..=MAX_ORDER).all(|q| {
        let x = turn * q as f64;
        (x - x.round()).abs() > 1e-7
    })
}

fn breaks_jorgensen(a: &M, b: &M) -> bool {
    let first = a.disc().norm_sq().sqrt();
    if first >= 1.0 - MARGIN || a.orbit_point().0 * b.orbit_point().0 > MAX_COSH {
        return false;
    }
    let conjugate = b.mul(&a.inv()).mul(&b.inv());
    let second = (a.mul(&conjugate).trace() - c(2.0, 0.0)).norm_sq().sqrt();
    second > MARGIN && first + second < 1.0 - MARGIN && !conjugate.same(a, MARGIN.sqrt())
}

/// The words up to a length in the generators, which should include inverses.
fn words(gens: &[M], longest: usize) -> Vec<M> {
    let mut words: Vec<(M, usize)> = gens.iter().enumerate().map(|(i, m)| (*m, i)).collect();
    let undoes = |i: usize, j: usize| gens[i].inv().same(&gens[j], 1e-9);
    let mut start = 0;
    for _ in 2..=longest {
        let end = words.len();
        for i in start..end {
            let (m, last) = words[i];
            for (j, g) in gens.iter().enumerate() {
                if !undoes(last, j) {
                    words.push((m.mul(g), j));
                }
            }
        }
        start = end;
    }
    words.into_iter().map(|w| w.0).collect()
}

/// Looks for a proof using the elements given, each paired with short words.
pub fn find_proof(gens: &[M], elements: &[M]) -> Option<Proof> {
    if elements.iter().any(is_infinite_rotation) {
        return Some(Proof::Rotation);
    }
    let short = words(gens, SHORT);
    elements.iter().any(|a| short.iter().any(|b| breaks_jorgensen(a, b))).then_some(Proof::Jorgensen)
}

/// Looks for a proof using words in the generators.
pub fn find_proof_in_words(gens: &[M]) -> Option<Proof> {
    find_proof(gens, &words(gens, LONG))
}
