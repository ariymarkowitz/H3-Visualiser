//! Things to do to a group, each given as the groups on the way.

use crate::math::*;
use crate::{drop::drop, pinch::pinch, simplify::simplify, twist::twist};

/// How many groups there are on a path, after the first. There is no way to fill in between them, as a cusp
/// would open up.
pub const STEPS: usize = 480;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Action {
    /// Shrinks the tubes of the quotient down to cusps.
    Pinch,
    /// Turns the quotient once around the loop of this generator.
    Twist(usize),
    /// Goes to a geometrically infinite group close to this one.
    Drop,
    /// Finds shorter generators of the same group.
    Simplify,
}

/// The groups on the way, starting with the one given, or none if there is nothing to do or it can't be done.
/// If there are only two, one isn't close to the other.
pub fn run(action: Action, input: &[M]) -> Vec<Vec<M>> {
    let Some(gens) = input.iter().map(M::normalized).collect::<Option<Vec<M>>>() else { return vec![] };
    let mut path = match action {
        Action::Pinch => pinch(&gens),
        Action::Twist(k) => twist(&gens, k),
        Action::Drop => drop(&gens),
        Action::Simplify => simplify(&gens),
    };
    let tidy = |x: f64| if x.abs() < 1e-14 { 0.0 } else { x };
    for step in &mut path {
        for ((m, g), old) in step.iter_mut().zip(&gens).zip(input) {
            // They keep their determinants, unless they are products of each other.
            let scale = if g.0 == old.0 || action == Action::Simplify { c(1.0, 0.0) } else { old.det().sqrt() };
            m.0 = m.0.map(|z| z * scale).map(|z| c(tidy(z.re), tidy(z.im)));
        }
    }
    if let Some(first) = path.first_mut() {
        *first = input.to_vec();
    }
    path
}
