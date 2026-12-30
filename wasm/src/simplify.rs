//! Finds shorter generators of the same group.

use crate::math::*;

/// With more error than this, it stops. This is a bound far above what it really is.
const MAX_ERROR: f64 = 1e-6;

/// Whichever of these makes an element the shortest, if any does: its place, and what it becomes.
fn best(gens: &[Approx], products: impl Fn(&Approx, &Approx) -> Vec<Approx>) -> Option<(usize, Approx)> {
    let mut best: Option<(f64, usize, Approx)> = None;
    // From the last, so that if one of two that are the same goes, the first is kept.
    for i in (0..gens.len()).rev() {
        for j in (0..gens.len()).filter(|&j| j != i) {
            for s in [gens[j], gens[j].inv()] {
                for x in products(&s, &gens[i]) {
                    let ratio = x.cosh() / gens[i].cosh();
                    if ratio < best.map_or(1.0 - 1e-9, |b| b.0) {
                        best = Some((ratio, i, x));
                    }
                }
            }
        }
    }
    // A worse one wouldn't help, as it only gets there more slowly.
    best.filter(|b| b.2.err <= MAX_ERROR).map(|(_, i, x)| (i, x))
}

/// The generators, then shorter ones, by how far they move the origin. Empty if none were found. If some aren't
/// needed, they become the identity. If the group has relations, there can be shorter ones still.
pub fn simplify(gens: &[M]) -> Vec<Vec<M>> {
    let mut out: Vec<Approx> = gens.iter().map(|&g| Approx::rounded(g)).collect();
    let mut changed = false;
    // Two at once add more error, so that is only done if one doesn't help.
    let one = |s: &Approx, g: &Approx| vec![s.mul(g), g.mul(s)];
    let two = |s: &Approx, g: &Approx| vec![s.mul(g).mul(s), s.mul(g).mul(&s.inv()), s.mul(s).mul(g), g.mul(s).mul(s)];
    while let Some((i, x)) = best(&out, one).or_else(|| best(&out, two)) {
        out[i] = if x.m.is_identity(1e-7 + x.err) { Approx::ID } else { x };
        changed = true;
    }
    // Of m and -m, the one that is more like the identity.
    let sign = |m: M| if m.trace().re < -1e-9 { M(m.0.map(|z| -z)) } else { m };
    if changed { vec![gens.to_vec(), out.iter().map(|g| sign(g.m)).collect()] } else { vec![] }
}
