//! Goes to a geometrically infinite group close to this one.
//!
//! Groups that can be reached from each other without any new cusps, and without breaking a relation, fill an
//! open part of a space. Those at its edge are still discrete, and either have a new cusp or are geometrically
//! infinite. There isn't a nearest one that is geometrically infinite, as those with a new cusp are the tips of
//! spikes that point inwards, with the others as close as anything to them. But there are only countably many
//! kinds of new cusp, and each needs a complex number to be right. So going in almost any direction, the first
//! group at the edge is geometrically infinite.
//!
//! So this goes in many directions at once, and stops at the first edge that isn't very close to a new cusp.

use crate::actions::STEPS;
use crate::domain::Domain;
use crate::guess::Guess;
use crate::math::*;
use crate::pinch::{det_row, short_loops, solve, Basis, Kept};
use std::f64::consts::TAU;

/// How many directions to go in, if there is one complex number to choose the group with, or more.
const DIRECTIONS: [usize; 2] = [16, 32];
/// How far to go in each step, as a part of the size of the matrices, and how many steps.
const STRIDE: f64 = 0.01;
const MAX_STRIDES: usize = 120;
/// How many edges to look at closely, of those that aren't close to a new cusp and of the others.
const MAX_EDGES: usize = 8;
/// How many times to halve the step that goes over the edge. The domain can't be found any closer to it.
const HALVINGS: usize = 22;
/// After this many, it is close enough to tell how short the loops are.
const FIRST_HALVINGS: usize = 10;
/// How far past that to look for groups that look geometrically infinite, as a part of the step. It isn't long
/// before they are proven not to be discrete.
const PAST: [f64; 2] = [1e-7, 1e-5];
const LOOKS: usize = 14;
/// With fewer faces than this, something went wrong early on in the search.
const LEAST_FACES: usize = 40;
/// A loop with less than this for half its length is close to being a cusp, unless there was one like that before.
const SHORT: f64 = 0.1;

const ZERO: C = c(0.0, 0.0);

/// A change of each entry of the generators.
type Change = Vec<C>;

fn size(v: &[C]) -> f64 {
    v.iter().map(|z| z.norm_sq()).sum::<f64>().sqrt()
}

/// The changes to leave out: those of what is kept, and those that only change the coordinates.
fn left_out(gens: &[M], kept: &Kept) -> Basis {
    let mut basis = Basis::default();
    for k in 0..gens.len() {
        basis.add(&det_row(gens, k).1, ZERO);
    }
    for e in &kept.equations {
        basis.add(&e.row(gens).1, ZERO);
    }
    for x in [[1.0, 0.0, 0.0, -1.0], [0.0, 1.0, 0.0, 0.0], [0.0, 0.0, 1.0, 0.0]] {
        let x = M(x.map(|x| c(x, 0.0)));
        // Conjugating by 1 + x changes g by xg - gx.
        let change = |g: &M| {
            let (p, q) = (x.mul(g).0, g.mul(&x).0);
            [0, 1, 2, 3].map(|i| (p[i] - q[i]).conj())
        };
        basis.add(&gens.iter().flat_map(change).collect::<Vec<C>>(), ZERO);
    }
    basis
}

/// The part of a change that isn't left out, scaled to size 1.
fn direction(v: &[C], basis: &Basis) -> Option<Change> {
    let mut v = v.to_vec();
    // Twice, for the rounding errors.
    for _ in 0..2 {
        for q in &basis.rows {
            let along = v.iter().zip(q).fold(ZERO, |s, (&a, &b)| s + a * b);
            v.iter_mut().zip(q).for_each(|(a, &b)| *a = *a - along * b.conj());
        }
    }
    let size = size(&v);
    (size > 1e-9).then(|| v.into_iter().map(|z| z.scale(1.0 / size)).collect())
}

fn moved(gens: &[M], change: &[C], by: f64, kept: &Kept) -> Option<Vec<M>> {
    let mut out = gens.to_vec();
    for (i, z) in change.iter().enumerate() {
        out[i / 4].0[i % 4] = out[i / 4].0[i % 4] + z.scale(by);
    }
    solve(&out, &kept.equations, &kept.values)
}

/// A way out from the group, as what it is after each step, and which way it goes from there.
type Way = Vec<(Vec<M>, Change)>;

/// Where the edge is in the last step of a way, and half the length of the shortest loop there.
struct Edge {
    way: Way,
    low: f64,
    high: f64,
    shortest: f64,
}

impl Edge {
    fn new(way: Way, stride: f64, kept: &Kept) -> Option<Edge> {
        let mut edge = Edge { way, low: 0.0, high: stride, shortest: 0.0 };
        edge.halve(FIRST_HALVINGS, kept)?;
        let gens = edge.at(edge.low, kept)?;
        edge.shortest = short_loops(&Domain::search(&gens), &gens).first().map_or(f64::INFINITY, |l| l.from.re);
        Some(edge)
    }

    fn at(&self, by: f64, kept: &Kept) -> Option<Vec<M>> {
        let (gens, change) = self.way.last()?;
        moved(gens, change, by, kept)
    }

    fn halve(&mut self, times: usize, kept: &Kept) -> Option<()> {
        for _ in 0..times {
            let middle = 0.5 * (self.low + self.high);
            if Domain::finishes(&self.at(middle, kept)?) { self.low = middle } else { self.high = middle }
        }
        Some(())
    }

    /// How far to go in the last step to get to where it looks geometrically infinite.
    fn find(&mut self, stride: f64, kept: &Kept) -> Option<f64> {
        self.halve(HALVINGS - FIRST_HALVINGS, kept)?;
        for i in 0..LOOKS {
            let by = self.low + stride * PAST[0] * (PAST[1] / PAST[0]).powf(i as f64 / (LOOKS - 1) as f64);
            let d = Domain::search(&self.at(by, kept)?);
            if !d.complete && d.guess.is_some_and(Guess::is_infinite) && d.face_count >= LEAST_FACES {
                return Some(by);
            }
            if d.proof.is_some() {
                break;
            }
        }
        None
    }
}

/// The groups on the way to one that looks geometrically infinite, or none if no way was found. The generators
/// should have determinant 1.
pub fn drop(gens: &[M]) -> Vec<Vec<M>> {
    let domain = Domain::search(gens);
    let has_edge = domain.class.as_ref().is_some_and(|c| c.name != "Elementary" && c.name != "Finite");
    if !domain.complete || domain.full || !has_edge {
        return vec![];
    }
    let kept = Kept::new(&domain, gens);
    let basis = left_out(gens, &kept);
    let free = (4 * gens.len()).saturating_sub(basis.rows.len());
    if free == 0 {
        return vec![];
    }
    let mut seed = 88172645463325252u64;
    let mut random = || {
        seed ^= seed << 13;
        seed ^= seed >> 7;
        seed ^= seed << 17;
        (seed >> 11) as f64 / (1u64 << 52) as f64 - 1.0
    };
    let mut any = || (0..4 * gens.len()).map(|_| c(random(), random())).collect::<Change>();
    let first = any();
    let starts: Vec<Change> = if free == 1 {
        // They are all multiples of each other.
        let turn = |k: usize| TAU * k as f64 / DIRECTIONS[0] as f64;
        (0..DIRECTIONS[0]).map(|k| first.iter().map(|&z| z * c(turn(k).cos(), turn(k).sin())).collect()).collect()
    } else {
        (0..DIRECTIONS[1]).map(|_| any()).collect()
    };
    let mut ways: Vec<Way> = starts.iter().filter_map(|v| Some(vec![(gens.to_vec(), direction(v, &basis)?)])).collect();

    let stride = STRIDE * size(&gens.iter().flat_map(|g| g.0).collect::<Vec<C>>());
    let short = SHORT.min(0.5 * short_loops(&domain, gens).first().map_or(f64::INFINITY, |l| l.from.re));
    let mut found: Option<(f64, Way)> = None;
    // Those that are too close to a new cusp are only used if there is nothing else.
    let mut close: Vec<Edge> = vec![];
    let mut tried = 0;
    'search: for _ in 0..MAX_STRIDES {
        for mut way in std::mem::take(&mut ways) {
            let last = way.last().unwrap();
            let Some(next) = moved(&last.0, &last.1, stride, &kept) else { continue };
            if Domain::finishes(&next) {
                if let Some(change) = direction(&last.1, &left_out(&next, &kept)) {
                    way.push((next, change));
                    ways.push(way);
                }
                continue;
            }
            let Some(mut edge) = Edge::new(way, stride, &kept) else { continue };
            if edge.shortest < short {
                close.push(edge);
                continue;
            }
            tried += 1;
            if let Some(by) = edge.find(stride, &kept) {
                found = Some((by, edge.way));
            }
            if found.is_some() || tried == MAX_EDGES {
                break 'search;
            }
        }
    }
    close.sort_by(|a, b| b.shortest.total_cmp(&a.shortest));
    let last = || close.into_iter().take(MAX_EDGES).find_map(|mut edge| Some((edge.find(stride, &kept)?, edge.way)));
    let Some((by, way)) = found.or_else(last) else { return vec![] };
    let length = (way.len() - 1) as f64 * stride + by;
    let at = |i: usize| {
        let t = i as f64 / STEPS as f64;
        let along = length * t * t * (3.0 - 2.0 * t);
        let k = if i == STEPS { way.len() - 1 } else { ((along / stride) as usize).min(way.len() - 1) };
        moved(&way[k].0, &way[k].1, if i == STEPS { by } else { along - k as f64 * stride }, &kept)
    };
    (0..=STEPS).map(at).collect::<Option<_>>().unwrap_or_default()
}
