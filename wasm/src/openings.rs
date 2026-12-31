//! Where a polyhedron cut out by elements of a group meets the sphere, and which of those
//! places would change if more elements were found.
//!
//! The edges of an opening are arcs of the circles where the faces meet the sphere. The
//! element of a face takes it to the face of its inverse. If the domain is finished
//! around some openings, this takes each of their arcs exactly onto another, and they
//! are glued together into a surface. An arc that isn't taken onto another shows that
//! a face is missing, either there or somewhere else around the same surface.

use crate::domain::{act_klein, Element};
use crate::math::*;
use std::f64::consts::TAU;

/// A circle where a face meets the sphere, and one of the arcs of it around the openings.
/// There is one for each arc, or one without an arc if there are none. Matches `Opening`
/// in domain.wgsl.
#[repr(C)]
#[derive(Clone, Copy, Debug)]
pub struct Opening {
    /// The face is in the plane n·x = off, given as (n, off).
    pub plane: [f32; 4],
    /// The unit vector from the middle of the circle to the middle of the arc, and the
    /// cosine of half the angle of the arc, or 2 if there is no arc.
    pub arc: [f32; 4],
    /// 1 if the opening is unfinished, then the number that its surface has in `Surfaces`, or -1 if there is no
    /// arc, then padding.
    pub unfinished: [f32; 4],
}

/// The shortest arc, as an angle. Shorter ones come from rounding, where several faces
/// meet at a cusp.
const MIN_TURN: f64 = 3e-4;
/// How far apart points on the sphere can be from leaving those out.
const ROUGHLY: f64 = 3e-4;
/// How close to touching two circles can be, for them to be taken to touch at a cusp.
const TOUCH_EPS: f64 = 1e-8;
/// How different two copies of the same element can be, relative to its size.
const SAME_EPS: f64 = 1e-6;

struct Circle {
    m: M,
    n: V3,
    off: f64,
    middle: V3,
    radius: f64,
    e1: V3,
    e2: V3,
}

impl Circle {
    fn new(e: &Element) -> Circle {
        let (n, off) = (e.n, e.off);
        let e1 = cross(n, if n[0].abs() < 0.6 { [1.0, 0.0, 0.0] } else { [0.0, 1.0, 0.0] });
        let e1 = scale(e1, 1.0 / dot(e1, e1).sqrt());
        Circle { m: e.m, n, off, middle: scale(n, off), radius: (1.0 - off * off).sqrt(), e1, e2: cross(n, e1) }
    }

    fn at(&self, angle: f64) -> V3 {
        let (y, x) = angle.sin_cos();
        [0, 1, 2].map(|i| self.middle[i] + self.radius * (x * self.e1[i] + y * self.e2[i]))
    }

    fn angle(&self, p: V3) -> f64 {
        let d = sub(p, self.middle);
        dot(d, self.e2).atan2(dot(d, self.e1))
    }

    /// The arcs that no other circle covers, as where they start and how far they turn.
    /// They stop at cusps, where the parts of the sphere on each side only touch.
    fn arcs(&self, others: &[Circle]) -> Vec<(f64, f64)> {
        let mut covered: Vec<(f64, f64)> = vec![];
        for c in others.iter().filter(|c| !std::ptr::eq(*c, self)) {
            let (x, y) = (self.radius * dot(c.n, self.e1), self.radius * dot(c.n, self.e2));
            // The points covered are those with a cosine above this, from the angle of (x, y).
            let least = (c.off - dot(c.n, self.middle)) / x.hypot(y);
            let half = match least {
                l if l > 1.0 + TOUCH_EPS => continue,
                l if l > 1.0 - TOUCH_EPS => 0.0,
                l if l > -1.0 => l.acos(),
                _ => return vec![],
            };
            let from = (y.atan2(x) - half).rem_euclid(TAU);
            covered.push((from, from + 2.0 * half));
        }
        covered.sort_by(|a, b| a.0.total_cmp(&b.0));
        let Some(last) = covered.iter().map(|c| c.1).max_by(f64::total_cmp) else { return vec![(0.0, TAU)] };
        let mut out = vec![];
        let mut reach = last - TAU;
        for (from, to) in covered {
            if from - reach > MIN_TURN {
                out.push((reach, from - reach));
            }
            reach = reach.max(to);
        }
        out
    }
}

struct Arc {
    circle: usize,
    from: f64,
    turn: f64,
}

fn distance(a: V3, b: V3) -> f64 {
    let d = sub(a, b);
    dot(d, d).sqrt()
}

/// Which arc of a circle has the point at this angle.
fn arc_at(arcs: &[Arc], circle: usize, angle: f64) -> Option<usize> {
    arcs.iter().position(|a| a.circle == circle && (angle - a.from).rem_euclid(TAU) <= a.turn)
}

fn find(parent: &mut [usize], mut i: usize) -> usize {
    while parent[i] != i {
        parent[i] = parent[parent[i]];
        i = parent[i];
    }
    i
}

/// The surfaces at infinity of the quotient, which the openings are glued together into.
#[derive(Default)]
pub struct Surfaces {
    circles: Vec<Circle>,
    arcs: Vec<Arc>,
    /// Which surface each arc is on the edge of a part of, as the number of one of its arcs.
    surface: Vec<usize>,
    /// Whether that surface is unfinished, for each arc.
    unfinished: Vec<bool>,
}

/// The elements are those of the faces that reach inside the ball.
pub(crate) fn surfaces(active: &[Element]) -> Surfaces {
    let mut circles: Vec<Circle> = vec![];
    for e in active {
        // Rounding can leave two faces from the same element.
        if !circles.iter().any(|c| c.m.same(&e.m, SAME_EPS * e.m.size())) {
            circles.push(Circle::new(e));
        }
    }
    let arcs: Vec<Arc> = circles
        .iter()
        .enumerate()
        .flat_map(|(circle, c)| c.arcs(&circles).into_iter().map(move |(from, turn)| Arc { circle, from, turn }))
        .collect();

    // Join the arcs around the same opening. Each one ends where the next starts.
    let mut parent: Vec<usize> = (0..arcs.len()).collect();
    let ends: Vec<(V3, V3)> =
        arcs.iter().map(|a| (circles[a.circle].at(a.from), circles[a.circle].at(a.from + a.turn))).collect();
    for i in 0..arcs.len() {
        let next = (0..arcs.len())
            .filter(|&j| arcs[j].circle != arcs[i].circle)
            .map(|j| (distance(ends[i].1, ends[j].0), j))
            .min_by(|a, b| a.0.total_cmp(&b.0));
        if let Some((_, j)) = next.filter(|n| n.0 < ROUGHLY) {
            let (a, b) = (find(&mut parent, i), find(&mut parent, j));
            parent[a] = b;
        }
    }
    // An opening can also have holes. Going straight across it leads from one arc to another.
    for i in 0..arcs.len() {
        for part in [0.1, 0.37, 0.5, 0.63, 0.9] {
            let circle = &circles[arcs[i].circle];
            let x = circle.at(arcs[i].from + part * arcs[i].turn);
            let away = sub(scale(x, circle.off), circle.n);
            let away = scale(away, 1.0 / dot(away, away).sqrt());
            let reach = |c: &Circle| {
                let (a, b) = (dot(c.n, x), dot(c.n, away));
                let most = a.hypot(b);
                (most > c.off).then(|| (b.atan2(a) - (c.off / most).acos()).rem_euclid(TAU))
            };
            let first = circles
                .iter()
                .enumerate()
                .filter_map(|(j, c)| Some((reach(c)?, j)))
                .min_by(|a, b| a.0.total_cmp(&b.0));
            let Some((t, j)) = first else { continue };
            let y = [0, 1, 2].map(|k| x[k] * t.cos() + away[k] * t.sin());
            if let Some(k) = arc_at(&arcs, j, circles[j].angle(y)) {
                let (a, b) = (find(&mut parent, i), find(&mut parent, k));
                parent[a] = b;
            }
        }
    }

    // Glue them to each other, noting any that don't fit.
    let mut loose = vec![];
    for i in 0..arcs.len() {
        let back = circles[arcs[i].circle].m.inv();
        let pair = circles
            .iter()
            .enumerate()
            .map(|(j, c)| (c.m.distance(&back), j))
            .min_by(|a, b| a.0.total_cmp(&b.0))
            .filter(|&(d, _)| d < SAME_EPS * back.size());
        // It is the other way round when seen from the other side.
        let (start, end) = (act_klein(&back, ends[i].1), act_klein(&back, ends[i].0));
        let fits = |j: &usize| {
            let whole = arcs[i].turn >= TAU && arcs[*j].turn >= TAU;
            whole || distance(ends[*j].0, start).max(distance(ends[*j].1, end)) < ROUGHLY
        };
        let pair = pair.map(|p| p.1);
        match pair.and_then(|c| (0..arcs.len()).filter(|&j| arcs[j].circle == c).find(fits)) {
            Some(j) => {
                let (a, b) = (find(&mut parent, i), find(&mut parent, j));
                parent[a] = b;
            }
            None => loose.push((i, pair)),
        }
    }
    let surface: Vec<usize> = (0..arcs.len()).map(|i| find(&mut parent, i)).collect();
    let unfinished = surface.iter().map(|&s| loose.iter().any(|&(i, _)| surface[i] == s)).collect();
    // What is missing can be small, so those still go with whatever is on the other side of their middles.
    for (i, pair) in loose {
        let Some(circle) = pair else { continue };
        let middle = act_klein(&circles[arcs[i].circle].m.inv(), circles[arcs[i].circle].at(arcs[i].from + arcs[i].turn / 2.0));
        if let Some(j) = arc_at(&arcs, circle, circles[circle].angle(middle)) {
            let (a, b) = (find(&mut parent, i), find(&mut parent, j));
            parent[a] = b;
        }
    }
    let surface = (0..arcs.len()).map(|i| find(&mut parent, i)).collect();
    Surfaces { circles, arcs, surface, unfinished }
}

impl Surfaces {
    /// The openings, as sent to the shader. The unfinished ones come first.
    pub fn openings(&self) -> Vec<Opening> {
        let mut out = vec![];
        for (i, circle) in self.circles.iter().enumerate() {
            let plane = pack_v3(circle.n, circle.off);
            let before = out.len();
            for (k, a) in self.arcs.iter().enumerate().filter(|(_, a)| a.circle == i) {
                let middle = scale(sub(circle.at(a.from + a.turn / 2.0), circle.middle), 1.0 / circle.radius);
                let half = if a.turn >= TAU { -1.0 } else { (a.turn / 2.0).cos() };
                let state = self.unfinished[k] as u8 as f32;
                out.push(Opening { plane, arc: pack_v3(middle, half), unfinished: [state, self.surface[k] as f32, 0.0, 0.0] });
            }
            if out.len() == before {
                out.push(Opening { plane, arc: [0.0, 0.0, 0.0, 2.0], unfinished: [0.0, -1.0, 0.0, 0.0] });
            }
        }
        out.sort_by(|a, b| b.unfinished[0].total_cmp(&a.unfinished[0]));
        out
    }

    /// Which surface a direction leads to. None if it isn't in the domain, or there are no edges, so there is
    /// only one.
    pub fn at(&self, v: V3) -> Option<usize> {
        // Nothing can be between the direction and the nearest arc.
        let away = |c: &Circle| dot(c.n, v).clamp(-1.0, 1.0).acos() - c.off.acos();
        let (circle, _) = self.circles.iter().map(away).enumerate().min_by(|a, b| a.1.total_cmp(&b.1)).filter(|c| c.1 >= 0.0)?;
        arc_at(&self.arcs, circle, self.circles[circle].angle(v)).map(|k| self.surface[k])
    }
}

fn pack_v3(v: V3, w: f64) -> [f32; 4] {
    [v[0] as f32, v[1] as f32, v[2] as f32, w as f32]
}
