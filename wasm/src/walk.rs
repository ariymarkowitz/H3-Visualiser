//! What to draw for a group that isn't discrete.
//!
//! Its limit set is nearly always the whole sphere, but some parts are reached by far more
//! words than others. So the shader follows random words and counts where they lead. See
//! density.wgsl. That only works if there are more than two limit points.

use crate::domain::{pack, pack_spinor};
use crate::math::*;
use crate::tree::symmetric_generators;

/// How long a word to look for a limit point with.
const MAX_WORD: usize = 6;

/// A generator or an inverse. Matches `Letter` in density.wgsl.
#[repr(C)]
#[derive(Clone, Copy, Debug)]
pub struct Letter {
    pub m: [f32; 8],
    /// Which letter is the inverse.
    pub inverse: u32,
    /// Which color it has.
    pub label: u32,
    _pad: [u32; 2],
    /// A limit point that an endless word starting with this letter leads to.
    pub start: [f32; 4],
}

pub enum Limits {
    /// All of the limit points, if there are at most two.
    Few(Vec<Spinor>),
    /// Random words in these lead all over the limit set.
    Many(Vec<Letter>),
}

/// A limit point, and the first letter of the endless word that leads to it.
type End = (Spinor, usize);

/// The limit points that w w w ... and w⁻¹ w⁻¹ ... lead to, for the shortest w that has any.
fn ends(m: &[M], inverse: &[usize]) -> Option<[End; 2]> {
    // With the first and last letters.
    let mut words: Vec<(M, usize, usize)> = (0..m.len()).map(|x| (m[x], x, x)).collect();
    for _ in 0..MAX_WORD {
        // Not a parabolic one if there is a choice, as it has only one.
        let size = |w: &M| w.disc().norm_sq();
        let found = words.iter().filter(|w| !w.0.limit_points().is_empty());
        if let Some(&(w, first, last)) = found.max_by(|a, b| size(&a.0).total_cmp(&size(&b.0))) {
            // It scales up the one that it moves points towards.
            let scaled = |s: Spinor| w.apply(s).iter().map(|z| z.norm_sq()).sum::<f64>();
            let [p, q] = w.fixed_points();
            let (p, q) = if scaled(p) >= scaled(q) { (p, q) } else { (q, p) };
            return Some([(p, first), (q, inverse[last])]);
        }
        words = words
            .iter()
            .flat_map(|&(w, first, last)| {
                (0..m.len()).filter(move |&x| inverse[x] != last).map(move |x| (w.mul(&m[x]), first, x))
            })
            .collect();
    }
    None
}

pub fn limits(input: &[M]) -> Limits {
    let gens = symmetric_generators(input);
    let m: Vec<M> = gens.iter().map(|g| g.m).collect();
    let inverse: Vec<usize> = gens.iter().map(|g| g.inverse as usize).collect();
    let Some(ends) = ends(&m, &inverse) else { return Limits::Few(vec![]) };
    let same = |s: Spinor, t: Spinor| (s[0] * t[1] - s[1] * t[0]).norm_sq() < 1e-12;
    let mut few = vec![ends[0].0, ends[1].0];
    if same(few[0], few[1]) {
        few.pop();
    }
    // If the generators only swap these points, there are no others.
    let is_few = |s: Spinor| few.iter().any(|&t| same(s, t));
    if m.iter().all(|g| few.iter().all(|&s| is_few(unit(g.apply(s))))) {
        return Limits::Few(few);
    }
    let letters = gens.iter().map(|g| {
        // If this cancels with the first letter of one, it doesn't with that of the other,
        // or w wouldn't be the shortest.
        let end = ends.iter().find(|end| end.1 != g.inverse as usize).unwrap_or(&ends[0]);
        let start = pack_spinor(&unit(g.m.apply(end.0)));
        Letter { m: pack(&g.m), inverse: g.inverse as u32, label: g.label, _pad: [0; 2], start }
    });
    Limits::Many(letters.collect())
}
