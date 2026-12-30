//! Signs screwed to the wall in front of where the domain is unfinished.

use crate::hyperboloid::*;
use crate::math::*;
use std::f64::consts::PI;

pub struct Sign {
    /// The point of the wall that its middle is at.
    pub place: Point,
    /// Moves that to the origin, with the sign facing along z, and y up.
    pub to_sign: M,
    /// Half of its width.
    pub size: f64,
    /// tanh of the radius of the wall there if it is a sphere, or 0 if it is flat.
    pub curve: f64,
}

/// Matches MOST_SIGNS in signs.ts.
const MOST_SIGNS: usize = 4;
/// Directions to try, and how close the best is found.
const SAMPLES: usize = 6000;
const FIRST_STEP: f64 = 0.03;
const LAST_STEP: f64 = 1e-4;
/// How many places to start from, how far apart, and how many times to move from each.
const MOST_TRIES: usize = 16;
const START_GAP: f64 = 0.02;
const MOST_MOVES: usize = 60;
/// How much of the space around the middle of a sign to fill, and the least space for one, unless there isn't
/// any place with more.
const FILL: f64 = 0.28;
const MOST_SIZE: f64 = 0.35;
const LEAST_ROOM: f64 = 0.3;
/// The cosine of the angle between two parts of the wall that look like one.
const SAME_WALL: f64 = 0.9998;

/// The directions to the right and up, when looking this way.
fn axes(out: V3) -> [V3; 2] {
    let right = unit_vector(cross(out, if out[2].abs() < 0.9 { [0.0, 0.0, 1.0] } else { [0.0, 1.0, 0.0] }));
    [right, cross(right, out)]
}

/// The unfinished wall. `faces` and `walls` are planes, and it is `reach` from the middle where there isn't
/// one of those.
struct Wall<'a, F> {
    faces: &'a [Point],
    walls: &'a [Point],
    reach: f64,
    is_unfinished: F,
}

impl<F: Fn(V3) -> bool> Wall<'_, F> {
    /// The wall that way, if it is one of `walls`, and tanh of how far away it is.
    fn towards(&self, v: V3) -> (Option<usize>, f64) {
        let (mut wall, mut away) = (None, self.reach.tanh());
        for (i, w) in self.walls.iter().enumerate() {
            let towards = dot(space(*w), v);
            if towards * away > w[3] {
                (wall, away) = (Some(i), w[3] / towards);
            }
        }
        (wall, away)
    }

    /// How far the wall is from any face that way, or from where another part of the wall is in front of it. If
    /// it is behind a face, this is minus how far. None if there isn't any wall.
    fn room(&self, v: V3) -> Option<f64> {
        let (wall, away) = self.towards(v);
        let cosh = 1.0 / (1.0 - away * away).sqrt();
        let past = |n: Point| cosh * (away * dot(space(n), v) - n[3]);
        let outside = self.faces.iter().map(|&n| past(n)).fold(f64::NEG_INFINITY, f64::max);
        if outside >= 0.0 {
            return Some((-outside).asinh());
        }
        // This is slow, so it is only checked for places that are in front of the faces.
        if wall.is_none() && !(self.is_unfinished)(v) {
            return None;
        }
        // One that is nearly the same doesn't show.
        let shows = |i: usize| wall.is_none_or(|j| i != j && product(self.walls[i], self.walls[j]) <= SAME_WALL);
        let others = (0..self.walls.len()).filter(|&i| shows(i)).map(|i| past(self.walls[i]));
        let space = (-others.fold(outside, f64::max)).asinh();
        let Some(wall) = wall else { return Some(space) };
        // From the nearest point of this wall to the middle, to where it is `reach` from there, and to here.
        let nearest = (1.0 + self.walls[wall][3].powi(2)).sqrt();
        let [edge, here] = [self.reach.cosh(), cosh].map(|c| (c / nearest).max(1.0).acosh());
        Some(space.min(edge - here))
    }

    fn sign(&self, v: V3, space: f64) -> Sign {
        let (wall, away) = self.towards(v);
        let cosh = 1.0 / (1.0 - away * away).sqrt();
        let place = point(scale(v, cosh * away), cosh);
        let back = wall.map_or(point(scale(v, -cosh), -cosh * away), |w| times(self.walls[w], -1.0));
        // Make these perpendicular to it.
        let [right, up] = axes(v).map(|a| point(a, 0.0));
        let flatten = |a: Point, others: &[Point]| {
            let start = plus(a, place, product(a, place));
            unit_normal(others.iter().fold(start, |b, &o| plus(b, o, -product(b, o))))
        };
        let y = flatten(up, &[back]);
        let x = flatten(right, &[back, y]);
        Sign { place, to_sign: from_lorentz(&[x, y, back, place]).inv(), size: (FILL * space).min(MOST_SIZE), curve: if wall.is_some() { 0.0 } else { away } }
    }
}

/// The places on the unfinished wall with the most space around them. There is always one if there is any of
/// the wall. `edges` are directions just inside the edges of the unfinished openings.
pub fn signs(faces: &[Point], walls: &[Point], edges: Vec<V3>, reach: f64, is_unfinished: impl Fn(V3) -> bool) -> Vec<Sign> {
    let wall = Wall { faces, walls, reach, is_unfinished };
    let spiral = (0..SAMPLES).map(|i| {
        let z = 1.0 - (2 * i + 1) as f64 / SAMPLES as f64;
        let (r, angle) = ((1.0 - z * z).sqrt(), i as f64 * PI * (3.0 - 5f64.sqrt()));
        [r * angle.cos(), r * angle.sin(), z]
    });
    // Small parts can be between those, so it also looks from the middle of each wall, and from the edges.
    let mut starts: Vec<(V3, f64)> =
        spiral.chain(edges).chain(walls.iter().map(|&w| unit_vector(space(w)))).filter_map(|v| Some((v, wall.room(v)?))).collect();
    starts.sort_by(|a, b| b.1.total_cmp(&a.1));
    let mut signs: Vec<(Sign, f64)> = vec![];
    let mut smaller: Option<(V3, f64)> = None;
    let mut tried: Vec<V3> = vec![];
    for (mut v, mut space) in starts {
        // It keeps going if there isn't one yet.
        let most = if smaller.is_some() || !signs.is_empty() { MOST_TRIES } else { 10 * MOST_TRIES };
        if signs.len() == MOST_SIGNS || tried.len() >= most {
            break;
        }
        if tried.iter().any(|&t| length(sub(t, v)) < START_GAP) {
            continue;
        }
        tried.push(v);
        // Move it to where there is the most space nearby.
        let (mut step, mut moves) = (FIRST_STEP, 0);
        while step > LAST_STEP && moves < MOST_MOVES {
            moves += 1;
            let [right, up] = axes(v);
            let better = (0..8).find_map(|k| {
                let (s, c) = (k as f64 * PI / 4.0).sin_cos();
                let w = unit_vector([0, 1, 2].map(|i| v[i] + step * (c * right[i] + s * up[i])));
                wall.room(w).filter(|&more| more > space + 1e-6).map(|more| (w, more))
            });
            match better {
                Some(better) => (v, space) = better,
                None => step /= 2.0,
            }
        }
        if space >= LEAST_ROOM {
            let sign = wall.sign(v, space);
            if !signs.iter().any(|(s, room)| (-product(s.place, sign.place)).max(1.0).acosh() < room.max(space)) {
                signs.push((sign, space));
            }
        } else if space > smaller.map_or(0.0, |s| s.1) {
            smaller = Some((v, space));
        }
    }
    if let (true, Some((v, space))) = (signs.is_empty(), smaller) {
        signs.push((wall.sign(v, space), space));
    }
    signs.into_iter().map(|s| s.0).collect()
}
