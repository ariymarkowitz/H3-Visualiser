//! Guesses what kind of group has a Dirichlet domain that wasn't finished. These are
//! not proofs: a group close to one of another kind looks the same as it.
//!
//! The first test is for punctured torus groups: free groups on a and b, where the
//! commutator is parabolic with trace -2. The simple closed curves on the torus are
//! the elements in the generating pairs {a, b}, up to conjugation. Each triple
//! (a, b, ab) has neighbours made by swapping one of the three for another curve, and
//! this joins the triples up into a tree with three branches at each. If x, y and z
//! are the traces of a triple, swapping z gives xy - z. In a geometrically finite
//! group only finitely many of these curves have traces below any bound, but going
//! towards the ending lamination of a degenerate end of the group, there is a path of
//! them that goes on forever.
//!
//! The second test is for any group. As faces are added to the domain, the part of the
//! sphere inside it shrinks to nothing if the limit set is the whole sphere, or else
//! to a fundamental domain for the action on the rest of the sphere.
//!
//! If neither is clear, that faces keep being found is itself a sign of a geometrically
//! infinite group. But if the faces leave nothing of the sphere and still
//! don't fit together, the group is probably not discrete, so there is no guess.

use crate::math::*;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Guess {
    GeometricallyFinite,
    SinglyDegenerate,
    DoublyDegenerate,
    /// Geometrically infinite, and the limit set is the whole sphere.
    FullLimitSet,
    /// Geometrically infinite, and the limit set isn't the whole sphere.
    PartLimitSet,
    /// Geometrically infinite, with nothing else clear.
    GeometricallyInfinite,
}

impl Guess {
    pub fn is_infinite(self) -> bool {
        self != Guess::GeometricallyFinite
    }
}

/// Traces up to this count as small.
const SMALL: f64 = 4.0;
/// How far to follow the paths, if the traces are accurate enough for that.
const MAX_DEPTH: usize = 20;
const MIN_DEPTH: usize = 12;
/// An error in the traces grows by up to about this much with each step.
const GROWTH: f64 = 2.2;
/// A discrete group has only a few paths, but others can have endlessly many.
const MAX_PATHS: usize = 100;

type Triple = [C; 3];

fn size(z: C) -> f64 {
    z.norm_sq().sqrt()
}

fn swapped(t: &Triple, i: usize) -> C {
    t[(i + 1) % 3] * t[(i + 2) % 3] - t[i]
}

/// The number of ends of a punctured torus group that look degenerate. None if it
/// isn't such a group, or can't be a discrete one, or there is too much error to tell.
pub fn degenerate_ends(a: &Approx, b: &Approx) -> Option<usize> {
    let commutator = a.mul(b).mul(&a.inv()).mul(&b.inv());
    if !(size(commutator.m.trace() + c(2.0, 0.0)) <= 1e-8 + 2.0 * commutator.err) {
        return None;
    }
    let ab = a.mul(b);
    let err = 2.0 * a.err.max(b.err).max(ab.err);
    let depth = ((0.01 / err).ln() / GROWTH.ln()).min(MAX_DEPTH as f64) as usize;
    if depth < MIN_DEPTH {
        return None;
    }

    // Go towards smaller traces, but only until they are small. The smallest may be
    // far along a path to a degenerate end, and the way back would look like another.
    let mut t: Triple = [a.m.trace(), b.m.trace(), ab.m.trace()];
    for _ in 0..200 {
        if t.iter().all(|&z| size(z) <= SMALL) {
            break;
        }
        let gain = |i: usize| size(swapped(&t, i)) - size(t[i]);
        let i = (0..3).min_by(|&i, &j| gain(i).total_cmp(&gain(j))).unwrap();
        if gain(i) > -1e-9 {
            break;
        }
        t[i] = swapped(&t, i);
    }

    // Follow every path of small traces. Side branches near the end of a path aren't
    // different ends, so only the first half of the path is compared.
    let mut paths: Vec<(Triple, Vec<usize>)> = vec![(t, vec![])];
    for _ in 0..depth {
        let mut next = vec![];
        for (t, path) in &paths {
            for i in (0..3).filter(|i| path.last() != Some(i)) {
                let z = swapped(t, i);
                // None of these curves can be a rotation or the identity.
                if z.im.abs() < 1e-9 && z.re.abs() < 2.0 - 1e-9 {
                    return None;
                }
                if size(z) <= SMALL {
                    let mut t = *t;
                    t[i] = z;
                    next.push((t, [&path[..], &[i]].concat()));
                }
            }
        }
        paths = next;
        if paths.len() > MAX_PATHS {
            return None;
        }
    }
    let mut ends: Vec<&[usize]> = paths.iter().map(|(_, path)| &path[..depth / 2]).collect();
    ends.sort();
    ends.dedup();
    // The surface group has only two ends.
    (ends.len() <= 2).then_some(ends.len())
}

/// Whether the limit set looks like the whole sphere, given how much of the sphere is
/// inside half the faces and inside all of them. None if it is hard to say.
fn looks_full(half: f64, all: f64) -> Option<bool> {
    if all < 0.01 && all < 0.6 * half {
        Some(true)
    } else if all > 0.01 && all > 0.9 * half {
        Some(false)
    } else {
        None
    }
}

/// The generators should be short, and the faces given by (T, V) for the orbit points
/// they come from, nearest first. `is_open` is whether they leave any of the sphere, which can be too
/// little of it to find by trying points.
pub fn guess(gens: &[Approx], faces: &[(f64, V3)], is_open: bool) -> Option<Guess> {
    const POINTS: usize = 20_000;
    let (mut half, mut all) = (0, 0);
    for i in 0..POINTS {
        let z = 1.0 - (2 * i + 1) as f64 / POINTS as f64;
        let (y, x) = (i as f64 * 2.399963229728653).sin_cos();
        let r = (1.0 - z * z).sqrt();
        let inside = |f: &(f64, V3)| f.0 - dot(f.1, [r * x, r * y, z]) >= 1.0;
        let (near, far) = faces.split_at(faces.len() / 2);
        if near.iter().all(inside) {
            half += 1;
            all += far.iter().all(inside) as usize;
        }
    }
    let full = looks_full(half as f64 / POINTS as f64, all as f64 / POINTS as f64);

    let torus = match gens {
        [a, b] => degenerate_ends(a, b),
        _ => None,
    };
    if all == 0 && !is_open {
        return None;
    }
    Some(match (torus, full) {
        (Some(0), Some(false)) => Guess::GeometricallyFinite,
        (Some(1), Some(false)) => Guess::SinglyDegenerate,
        (Some(2), Some(true)) => Guess::DoublyDegenerate,
        (None, Some(true)) => Guess::FullLimitSet,
        (None, Some(false)) => Guess::PartLimitSet,
        // It isn't clear, or the tests disagree.
        _ => Guess::GeometricallyInfinite,
    })
}
