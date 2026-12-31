//! Dirichlet domains, and the data the limit set shader needs from them.
//!
//! The Dirichlet domain D of a discrete group G is the set of points at least
//! as close to the origin o as to any other point of the orbit Go. In the Klein
//! model the points closer to o than to go form a half-space, so D is a convex
//! polyhedron. Each face comes from one element g, and the point z of the closed
//! ball is outside that face exactly when g⁻¹ moves z closer to o (for boundary
//! points: when the derivative of g⁻¹ at z is more than 1).
//!
//! The faces are found by closing up the generators: a product of two face
//! elements that cuts D is added as a new face. Only products that show a face not
//! matching its partner are tried, until there are none; then the rest are checked
//! too. Once no product cuts D, its faces match up in pairs. By Poincaré's theorem D is then the true domain if
//! the copies of D around each edge also fit together exactly.

use crate::classify::{classify, Class};
use crate::faces::{faces, Face as GluedFace};
use crate::discrete::{breaks_jorgensen, find_dense_translations, find_proof, find_proof_in_words, product, seems_to_break_jorgensen, Proof, LONG, QUICK};
use crate::guess::{guess, Guess};
use crate::math::*;
use crate::openings::{surfaces, Opening, Surfaces};
use crate::tree::symmetric_generators;
use crate::walk::{limits, Letter, Limits};
use crate::word::{cancellations, Packed, Word};
use std::{cell::Cell, collections::HashSet, f64::consts::PI};

const PLANE_EPS: f64 = 1e-10;
/// Faces that only just reach into the ball are treated as missing it. Faces
/// through an ideal vertex touch the ball there without cutting it.
const BALL_EPS: f64 = 1e-8;
/// How far the other face at an edge can be from it, going around the edge. Rounding errors add up on
/// the way, and are bigger for groups with many faces. The way still has to end at the identity.
const EDGE_EPS: f64 = 1e-6;
/// Elements moving the origin less than this mean the origin is a bad base point.
const MIN_COSH: f64 = 1.0 + 2e-4;
/// Geometrically finite groups can have any number of faces, but only have more than this
/// when they are extremely close to one that isn't. Many more, and rounding errors in long
/// words can spoil the domain of a geometrically infinite group.
const MAX_ACTIVE: usize = 250;
const MAX_PRODUCTS: usize = 400_000;
const MAX_ROUNDS: usize = 150;
/// Elements that may have more error than this are compared with the products of their words.
const MAX_ELEMENT_ERROR: f64 = 1e-8;
/// The most letters to multiply out for that.
const MAX_LETTERS: usize = 1_500_000;
/// The most faces once the search has gone wrong.
const MAX_COLLAPSED: usize = 60;
/// The most copies of D to look for around an edge.
pub(crate) const MAX_CYCLE: usize = 400;
/// If the search ends without a domain, the elements with more error than this are not to
/// be trusted, and it goes back to before they came up. (The bounds on the error are far
/// above what it really is, so the first polyhedron with more than this many faces is
/// trusted anyway.)
const MAX_FACE_ERROR: f64 = 1e-2;
const TRUSTED_FACES: usize = 90;
/// With more error than this in the shortened generators, the picture may be right but
/// nothing is said about the group.
const MAX_ERROR: f64 = 1e-6;
/// With more than this, there isn't even a picture.
const MAX_ROUGH_ERROR: f64 = 1e-3;
/// Limits on what is sent to the shader.
const MAX_SHORTCUTS: usize = 100;
const MAX_POINTS: usize = 64;
const MIN_POINTS: usize = 16;
/// How many places to choose those from.
const SAMPLES: usize = 300;
/// If there is too much rounding error to tell whether the group is discrete, or it isn't,
/// the faces are of little use, so there are only a few.
const MAX_ROUGH_FACES: usize = 20;
const MAX_ROUGH_STEPS: usize = 32;
/// The most a sped-up step may move the origin (as cosh), to suit f32.
const MAX_POWER_COSH: f64 = 1e5;

#[derive(Clone, Debug)]
pub(crate) struct Element {
    id: u32,
    pub m: M,
    /// A bound on the error in m.
    pub err: f64,
    pub word: Word,
    cosh: f64,
    /// The half-space nearer to o is n·x <= off, in the Klein model.
    pub n: V3,
    pub off: f64,
}

impl Element {
    fn new(id: u32, Approx { m, err }: Approx, word: Word) -> Element {
        let (n, off, cosh) = bisector(&m);
        Element { id, m, err, word, cosh, n, off }
    }

    fn approx(&self) -> Approx {
        Approx { m: self.m, err: self.err }
    }
}

fn bisector(m: &M) -> (V3, f64, f64) {
    let (t, v) = m.orbit_point();
    let len = dot(v, v).sqrt();
    (scale(v, 1.0 / len), (t - 1.0) / len, t)
}

#[derive(Clone)]
pub(crate) struct Face {
    /// None for the faces of the box that D is cut from.
    pub element: Option<Element>,
    pub n: V3,
    pub off: f64,
    pub polygon: Vec<V3>,
}

/// Distance from the origin to a segment.
fn segment_distance(a: V3, b: V3) -> f64 {
    let ab = sub(b, a);
    let len = dot(ab, ab);
    let t = if len > 0.0 { (-dot(a, ab) / len).clamp(0.0, 1.0) } else { 0.0 };
    let p = lerp(a, b, t);
    dot(p, p).sqrt()
}

/// The part of a segment inside the ball, unless that is tiny.
pub(crate) fn clip_to_ball(a: V3, b: V3) -> Option<(V3, V3)> {
    let ab = sub(b, a);
    let (qa, qb, qc) = (dot(ab, ab), dot(a, ab), dot(a, a) - 1.0);
    let disc = qb * qb - qa * qc;
    if qa < 1e-12 || disc <= 0.0 {
        return None;
    }
    let (t0, t1) = (((-qb - disc.sqrt()) / qa).max(0.0), ((-qb + disc.sqrt()) / qa).min(1.0));
    ((t1 - t0) * qa.sqrt() > 1e-4).then(|| (lerp(a, b, t0), lerp(a, b, t1)))
}

/// The action of m on a point of the Klein ball.
pub(crate) fn act_klein(m: &M, x: V3) -> V3 {
    // (t, v) corresponds to the Hermitian matrix [[t + z, x - iy], [x + iy, t - z]]
    // up to the sign convention of `orbit_point`, and m acts by h -> m h m*.
    let h = M([c(1.0 + x[2], 0.0), c(x[0], -x[1]), c(x[0], x[1]), c(1.0 - x[2], 0.0)]);
    let star = M([m.0[0].conj(), m.0[2].conj(), m.0[1].conj(), m.0[3].conj()]);
    let [p, q, _, s] = m.mul(&h).mul(&star).0;
    let t = p.re + s.re;
    [2.0 * q.re / t, -2.0 * q.im / t, (p.re - s.re) / t]
}

#[derive(Default)]
pub(crate) struct Polyhedron {
    pub faces: Vec<Face>,
}

enum Edges {
    Fit,
    /// An element that takes D to a copy overlapping it.
    Overlap(Approx, Word),
    Unknown,
}

impl Polyhedron {
    fn new() -> Polyhedron {
        // Big enough to contain the ball with room around the points where it
        // would touch a tight box.
        const R: f64 = 2.0;
        let mut faces = vec![];
        for axis in 0..3 {
            for sign in [-1.0, 1.0] {
                let mut n = [0.0; 3];
                n[axis] = sign;
                let polygon = [(-R, -R), (R, -R), (R, R), (-R, R)]
                    .map(|(u, v)| {
                        let mut p = [0.0; 3];
                        p[axis] = sign * R;
                        p[(axis + 1) % 3] = u;
                        p[(axis + 2) % 3] = v;
                        p
                    })
                    .to_vec();
                faces.push(Face { element: None, n, off: R, polygon });
            }
        }
        Polyhedron { faces }
    }

    /// Whether the polygon lying in the plane (n, off) reaches inside the ball.
    /// `on_edge` is whether one of its edges does.
    fn reaches_ball(&self, n: V3, off: f64, on_edge: bool) -> bool {
        // The nearest point of the plane to o, if it is in the polygon.
        on_edge || {
            let p = scale(n, off);
            off < 1.0 - BALL_EPS && self.faces.iter().all(|f| dot(f.n, p) <= f.off + PLANE_EPS)
        }
    }

    /// Whether the plane removes part of D inside the ball.
    fn is_cut_by(&self, n: V3, off: f64) -> bool {
        if !self.faces.iter().any(|f| f.polygon.iter().any(|&p| dot(n, p) > off + PLANE_EPS)) {
            return false;
        }
        let on_edge = self.faces.iter().any(|f| {
            let mut ends = [[0.0; 3]; 2];
            let mut count = 0;
            for (i, &a) in f.polygon.iter().enumerate() {
                let b = f.polygon[(i + 1) % f.polygon.len()];
                let (da, db) = (dot(n, a) - off, dot(n, b) - off);
                if (da > 0.0) != (db > 0.0) && count < 2 {
                    ends[count] = lerp(a, b, da / (da - db));
                    count += 1;
                }
            }
            count == 2 && segment_distance(ends[0], ends[1]) < 1.0 - BALL_EPS
        });
        self.reaches_ball(n, off, on_edge)
    }

    fn cut(&mut self, element: Element) {
        let (n, off) = (element.n, element.off);
        let mut cap: Vec<V3> = vec![];
        let mut removed = false;
        for f in &mut self.faces {
            let side: Vec<f64> = f.polygon.iter().map(|&p| dot(n, p) - off).collect();
            if side.iter().all(|&s| s <= PLANE_EPS) {
                cap.extend(f.polygon.iter().zip(&side).filter(|(_, s)| s.abs() <= PLANE_EPS).map(|(p, _)| *p));
                continue;
            }
            removed = true;
            let len = f.polygon.len();
            let mut out = Vec::with_capacity(len + 1);
            for i in 0..len {
                let j = (i + 1) % len;
                let (a, b) = (f.polygon[i], f.polygon[j]);
                if side[i] <= PLANE_EPS {
                    out.push(a);
                    if side[i] >= -PLANE_EPS {
                        cap.push(a);
                    }
                }
                if (side[i] > PLANE_EPS && side[j] < -PLANE_EPS) || (side[i] < -PLANE_EPS && side[j] > PLANE_EPS) {
                    let p = lerp(a, b, side[i] / (side[i] - side[j]));
                    out.push(p);
                    cap.push(p);
                }
            }
            f.polygon = out;
        }
        if !removed {
            return;
        }
        self.faces.retain(|f| f.polygon.len() >= 3);

        // Order the new face's vertices around its centre, dropping repeats.
        if cap.is_empty() {
            return;
        }
        let centre = scale(cap.iter().fold([0.0; 3], |s, p| [s[0] + p[0], s[1] + p[1], s[2] + p[2]]), 1.0 / cap.len() as f64);
        let axis = if n[0].abs() < 0.6 { [1.0, 0.0, 0.0] } else { [0.0, 1.0, 0.0] };
        let e1 = cross(n, axis);
        let e2 = cross(n, e1);
        let mut order: Vec<(f64, V3)> = cap
            .into_iter()
            .map(|p| {
                let d = sub(p, centre);
                (dot(d, e2).atan2(dot(d, e1)), p)
            })
            .collect();
        order.sort_by(|a, b| a.0.total_cmp(&b.0));
        let mut polygon: Vec<V3> = vec![];
        let close = |a: V3, b: V3| dot(sub(a, b), sub(a, b)) < 1e-18;
        for (_, p) in order {
            if polygon.last().map_or(true, |&q| !close(p, q)) {
                polygon.push(p);
            }
        }
        while polygon.len() > 1 && close(polygon[0], polygon[polygon.len() - 1]) {
            polygon.pop();
        }
        if polygon.len() >= 3 {
            self.faces.push(Face { element: Some(element), n, off, polygon });
        }
    }

    /// Elements whose faces reach inside the ball. The others only bound the part
    /// of the polyhedron outside it.
    fn active(&self) -> Vec<Element> {
        self.faces
            .iter()
            .filter_map(|f| {
                let e = f.element.as_ref()?;
                let len = f.polygon.len();
                let on_edge = (0..len).any(|i| segment_distance(f.polygon[i], f.polygon[(i + 1) % len]) < 1.0 - BALL_EPS);
                self.reaches_ball(f.n, f.off, on_edge).then(|| e.clone())
            })
            .collect()
    }

    /// Pairs (a, b) of active elements where the product ab may cut the face of a.
    /// That face should be taken by a⁻¹ onto the face of a⁻¹. If not, either the image
    /// leaves D, and b is the face it leaves through, or it crosses an edge of the
    /// face of a⁻¹, and b is the face on the other side. There are only about as many
    /// of these as D has edges.
    fn mismatches(&self, active: &[Element]) -> Vec<(usize, usize)> {
        let sides: Vec<Vec<(V3, V3)>> = active
            .iter()
            .map(|e| {
                let face = self.faces.iter().find(|f| f.element.as_ref().is_some_and(|g| g.id == e.id));
                let polygon = face.map_or(&[][..], |f| &f.polygon);
                (0..polygon.len()).filter_map(|i| clip_to_ball(polygon[i], polygon[(i + 1) % polygon.len()])).collect()
            })
            .collect();
        let mut out = vec![];
        for (i, a) in active.iter().enumerate() {
            // Some points of the face, inside the ball.
            let mut points: Vec<V3> = sides[i].iter().map(|&(p, q)| lerp(p, q, 0.5)).collect();
            if !points.is_empty() {
                points.push(scale(points.iter().fold([0.0; 3], |s, p| [0, 1, 2].map(|i| s[i] + p[i])), 1.0 / points.len() as f64));
            }
            let nearest = scale(a.n, a.off);
            if self.faces.iter().all(|f| dot(f.n, nearest) <= f.off + PLANE_EPS) {
                points.push(nearest);
            }
            let back = a.m.inv();
            for p in points {
                let image = act_klein(&back, p);
                // The first face on the way from o to the image.
                let exit = active.iter().map(|e| dot(e.n, image) / e.off).enumerate().max_by(|a, b| a.1.total_cmp(&b.1));
                out.extend(exit.filter(|&(_, r)| r > 1.0 + 1e-9).map(|(j, _)| (i, j)));
            }
            // An element and its inverse are added together, as ids 2k and 2k + 1.
            let Some(partner) = active.iter().position(|e| e.id == a.id ^ 1) else { continue };
            for &(p, q) in &sides[partner] {
                let on = |e: &Element, x: V3| (dot(e.n, x) - e.off).abs() < 1e-8;
                out.extend((0..active.len()).filter(|&j| j != partner && on(&active[j], p) && on(&active[j], q)).map(|j| (i, j)));
            }
        }
        out
    }

    /// Planes that would cut the polyhedron next, given as (n, off). D is on the inside of
    /// all of them.
    fn next_cuts(&self, active: &[Element]) -> Vec<[f32; 4]> {
        let mut out: Vec<[f32; 4]> = vec![];
        // With rounding error, a product can be an element that is already a face.
        let same = |p: &[f32; 4], q: &[f32; 4]| (0..4).all(|k| (p[k] - q[k]).abs() < 1e-5);
        let plane = |n: V3, off: f64| [n[0] as f32, n[1] as f32, n[2] as f32, off as f32];
        let faces: Vec<_> = active.iter().map(|e| bisector(&e.m)).map(|(n, off, _)| plane(n, off)).collect();
        for (i, j) in self.mismatches(active) {
            // With more rounding error, only the word shows that it is the identity or a face.
            let word = active[i].word.concat(&active[j].word);
            if word.len() == 0 || active.iter().any(|e| e.word.same(&word)) {
                continue;
            }
            let (n, off, cosh) = bisector(&active[i].m.mul(&active[j].m));
            if cosh >= MIN_COSH && self.is_cut_by(n, off) {
                let plane = plane(n, off);
                if !faces.iter().chain(&out).any(|p| same(p, &plane)) {
                    out.push(plane);
                }
            }
        }
        out
    }

    /// Walks through the copies of D around each edge, which should come back to D
    /// after one turn.
    fn check_edges(&self, active: &[Element]) -> Edges {
        for f in &self.faces {
            let Some(first) = &f.element else { continue };
            for (i, &a) in f.polygon.iter().enumerate() {
                let b = f.polygon[(i + 1) % f.polygon.len()];
                let Some((start, end)) = clip_to_ball(a, b) else { continue };
                let x = lerp(start, end, 0.5);
                // x is the point of the edge as seen from the copy m·D.
                let mut x = x;
                let mut m = Approx::ID;
                let mut word = Word::default();
                let mut cross = first;
                let mut closed = false;
                for _ in 0..MAX_CYCLE {
                    m = m.mul(&cross.approx());
                    word = word.concat(&cross.word);
                    if m.m.is_identity(1e-5) {
                        closed = true;
                        break;
                    }
                    let (n, off, cosh) = bisector(&m.m);
                    if cosh < MIN_COSH || self.is_cut_by(n, off) {
                        return Edges::Overlap(m, word);
                    }
                    let back = cross.m.inv();
                    x = act_klein(&back, x);
                    let next = active
                        .iter()
                        .filter(|e| !e.m.same(&back, 1e-6))
                        .map(|e| ((dot(e.n, x) - e.off).abs(), e))
                        .min_by(|a, b| a.0.total_cmp(&b.0));
                    match next {
                        Some((distance, e)) if distance < EDGE_EPS => cross = e,
                        _ => return Edges::Unknown,
                    }
                }
                if !closed {
                    return Edges::Unknown;
                }
            }
        }
        Edges::Fit
    }

    /// The words from going around each edge until that is the identity.
    pub fn edge_words(&self, active: &[Element]) -> Vec<Word> {
        let mut out = vec![];
        for f in &self.faces {
            let Some(first) = &f.element else { continue };
            for (i, &a) in f.polygon.iter().enumerate() {
                let Some((start, end)) = clip_to_ball(a, f.polygon[(i + 1) % f.polygon.len()]) else { continue };
                let (mut x, mut m, mut word, mut cross) = (lerp(start, end, 0.5), M::ID, Word::default(), first);
                for _ in 0..MAX_CYCLE {
                    m = m.mul(&cross.m);
                    word = word.concat(&cross.word);
                    if m.is_identity(1e-5) {
                        out.push(word);
                        break;
                    }
                    let back = cross.m.inv();
                    x = act_klein(&back, x);
                    let others = active.iter().filter(|e| !e.m.same(&back, 1e-6));
                    let Some(next) = others.min_by(|a, b| (dot(a.n, x) - a.off).abs().total_cmp(&(dot(b.n, x) - b.off).abs())) else { break };
                    cross = next;
                }
            }
        }
        out
    }

    /// Cuts the outlines of the faces, inside the ball, into short pieces.
    fn outline(&self) -> Vec<Rim> {
        const EDGE_PIECES: usize = 20;
        const ARC_PIECE: f64 = PI / 40.0;
        let mut out = vec![];
        for f in self.faces.iter().filter(|f| f.element.is_some() && f.off < 1.0) {
            // The plane meets the sphere in a circle, with these axes.
            let middle = scale(f.n, f.off);
            let radius = (1.0 - f.off * f.off).sqrt();
            let e1 = cross(f.n, if f.n[0].abs() < 0.6 { [1.0, 0.0, 0.0] } else { [0.0, 1.0, 0.0] });
            let e1 = scale(e1, 1.0 / dot(e1, e1).sqrt());
            let e2 = cross(f.n, e1);
            let on_circle = |angle: f64| {
                let (y, x) = angle.sin_cos();
                let d = [0, 1, 2].map(|i| x * e1[i] + y * e2[i]);
                [0, 1, 2].map(|i| middle[i] + radius * d[i])
            };
            let angle = |p: V3| {
                let d = sub(p, middle);
                dot(d, e2).atan2(dot(d, e1))
            };

            // Anticlockwise, seen from outside.
            let mut polygon = f.polygon.clone();
            let area: f64 = (1..polygon.len() - 1)
                .map(|i| dot(f.n, cross(sub(polygon[i], polygon[0]), sub(polygon[i + 1], polygon[0]))))
                .sum();
            if area < 0.0 {
                polygon.reverse();
            }
            let len = polygon.len();
            let sides: Vec<(V3, V3)> = (0..len).filter_map(|i| clip_to_ball(polygon[i], polygon[(i + 1) % len])).collect();

            let mut points: Vec<V3> = vec![];
            let arc = |points: &mut Vec<V3>, from: f64, turn: f64| {
                let n = (turn / ARC_PIECE).ceil().max(1.0);
                points.extend((0..n as usize).map(|i| on_circle(from + turn * i as f64 / n)));
            };
            if sides.is_empty() {
                // Either the circle is the whole outline, or the face misses the ball.
                if !self.faces.iter().all(|g| dot(g.n, middle) <= g.off + PLANE_EPS) {
                    continue;
                }
                arc(&mut points, 0.0, 2.0 * PI);
            }
            for (i, &(a, b)) in sides.iter().enumerate() {
                // Closer together towards the ends, as the Klein model squashes
                // what is near the sphere.
                points.extend((0..EDGE_PIECES).map(|k| lerp(a, b, (1.0 - (PI * k as f64 / EDGE_PIECES as f64).cos()) / 2.0)));
                let next = sides[(i + 1) % sides.len()].0;
                if dot(sub(b, next), sub(b, next)) < 1e-10 {
                    continue;
                }
                arc(&mut points, angle(b), (angle(next) - angle(b)).rem_euclid(2.0 * PI));
            }

            let centre = scale(points.iter().fold([0.0; 3], |s, p| [0, 1, 2].map(|i| s[i] + p[i])), 1.0 / points.len() as f64);
            let pack = |p: V3, w: f64| [p[0] as f32, p[1] as f32, p[2] as f32, w as f32];
            let point = |p: V3| pack(p, (1.0 - dot(p, p)).max(0.0));
            for (i, &p) in points.iter().enumerate() {
                let q = points[(i + 1) % points.len()];
                out.push(Rim { p: point(p), q: point(q), centre: pack(centre, 0.0), plane: pack(f.n, f.off) });
            }
        }
        out
    }

    /// Whether none of the polyhedron is outside the closed ball.
    fn is_inside_ball(&self) -> bool {
        self.faces.iter().flat_map(|f| &f.polygon).all(|&p| dot(p, p).sqrt() < 1.0 + 1e-6)
    }

    /// Points where the polyhedron's edges touch the sphere without crossing it.
    /// Any cusp on the boundary of D is one of these.
    pub fn ideal_points(&self, eps: f64) -> Vec<V3> {
        let mut out: Vec<V3> = vec![];
        let mut add = |p: V3| {
            let r = dot(p, p).sqrt();
            if (r - 1.0).abs() < eps {
                let p = scale(p, 1.0 / r);
                if out.iter().all(|&q| dot(sub(p, q), sub(p, q)) > 1e-8) {
                    out.push(p);
                }
            }
        };
        for f in &self.faces {
            for (i, &a) in f.polygon.iter().enumerate() {
                let b = f.polygon[(i + 1) % f.polygon.len()];
                add(a);
                let ab = sub(b, a);
                let t = -dot(a, ab) / dot(ab, ab);
                if t > 0.0 && t < 1.0 {
                    add(lerp(a, b, t));
                }
            }
        }
        out
    }
}

/// Cells along each side of a face of the grid. Matches limit.wgsl.
pub const GRID: usize = 16;

/// For each cell of a grid on the sphere, the steps that could be the best one at some
/// point in it, so that the shader needn't try them all. The cells are those of a cube
/// projected onto the sphere. Starts with where the list of faces for each cell starts,
/// and its list of shortcuts, and then the end; then come the lists.
fn grid(steps: &[Step], face_count: usize) -> Vec<u32> {
    let h = 1.0 / GRID as f64;
    let planes: Vec<(f64, V3, f64)> = steps
        .iter()
        .map(|s| {
            let w = [-s.row[1] as f64, -s.row[2] as f64, -s.row[3] as f64];
            (s.row[0] as f64, w, dot(w, w))
        })
        .collect();
    let cells = 6 * GRID * GRID;
    let mut starts = Vec::with_capacity(2 * cells + 1);
    let mut lists: Vec<u32> = vec![];
    let mut bounds = vec![(0.0, 0.0); steps.len()];
    for cell in 0..cells {
        let (side, q, p) = (cell / (GRID * GRID), cell / GRID % GRID, cell % GRID);
        let at = |x: f64, y: f64| {
            let mut v = [0.0; 3];
            v[side / 2] = if side % 2 == 1 { -1.0 } else { 1.0 };
            v[(side / 2 + 1) % 3] = x;
            v[(side / 2 + 2) % 3] = y;
            scale(v, 1.0 / dot(v, v).sqrt())
        };
        let (x, y) = ((2 * p + 1) as f64 * h - 1.0, (2 * q + 1) as f64 * h - 1.0);
        let v = at(x, y);
        // The cell is within an angle r of v. Slightly more, for rounding in the shader.
        let cos = [(-h, -h), (h, -h), (-h, h), (h, h)].iter().map(|(a, b)| dot(v, at(x + a, y + b))).fold(1.0, f64::min) - 1e-5;
        let sin = (1.0 - cos * cos).sqrt();
        // The least and greatest that T - w·u can be in the cell.
        for (b, (t, w, len)) in bounds.iter_mut().zip(&planes) {
            let along = dot(*w, v);
            let across = (len - along * along).max(0.0).sqrt();
            let len = len.sqrt();
            let most = if along >= len * cos { len } else { along * cos + across * sin };
            let least = if along <= -len * cos { -len } else { along * cos - across * sin };
            *b = (t - most, t - least);
        }
        let best = bounds[..face_count].iter().map(|b| b.1).fold(1.0, f64::min) * (1.0 + 1e-5);
        for range in [0..face_count, face_count..steps.len()] {
            starts.push(lists.len() as u32);
            lists.extend(range.filter(|&i| bounds[i].0 <= best).map(|i| i as u32));
        }
    }
    starts.push(lists.len() as u32);
    let offset = starts.len() as u32;
    starts.iter_mut().for_each(|s| *s += offset);
    starts.extend(lists);
    starts
}

/// One element for the shader to apply. Matches `Step` in limit.wgsl.
#[repr(C)]
#[derive(Clone, Copy, Debug)]
pub struct Step {
    /// (T, -V) for the orbit point of the face: its product with (1, u) is the
    /// inverse of the derivative of the element at u.
    pub row: [f32; 4],
    /// The element, taking points outside the face closer to o.
    pub m: [f32; 8],
    /// The word of the inverse of m, as given by `Packed::add`.
    pub word: [u32; 4],
}

/// A short piece of a face's outline, and the face it belongs to. Points are in
/// the Klein model, with 1 - |x|² as the last entry. Matches `Rim` in domain.wgsl.
#[repr(C)]
#[derive(Clone, Copy, Debug)]
pub struct Rim {
    pub p: [f32; 4],
    pub q: [f32; 4],
    /// A point inside the face.
    pub centre: [f32; 4],
    /// The face is in the plane n·x = off, given as (n, off).
    pub plane: [f32; 4],
}

#[derive(Default)]
pub struct Domain {
    /// Faces of the domain, by increasing displacement, then shortcuts.
    pub steps: Vec<Step>,
    pub face_count: usize,
    /// The letters of the steps' words, two bits each.
    pub words: Vec<u32>,
    /// How much the words of each pair of faces cancel.
    pub cancellations: Vec<u32>,
    /// Which steps to try where.
    pub grid: Vec<u32>,
    /// Spinors of limit points. One of them is about as close as any to each point of D.
    pub points: Vec<[f32; 4]>,
    /// If the group isn't discrete, there are no steps, and the limit set is found by
    /// following random words in these. Empty if the points are all of the limit set.
    pub letters: Vec<Letter>,
    /// The change of base point: the domain is for base⁻¹ G base.
    pub base: [f32; 8],
    /// Whether the face pairing closed up, so the group is discrete.
    pub complete: bool,
    /// Whether the limit set is the whole sphere.
    pub full: bool,
    pub cusp_count: usize,
    /// Whether there is too much rounding error to say anything about the group.
    pub imprecise: bool,
    /// Proof that the group isn't discrete, if one was found.
    pub proof: Option<Proof>,
    /// What kind of group it is, if the domain is complete.
    pub class: Option<Class>,
    /// What kind of group it looks like, if neither a domain nor a proof was found.
    pub guess: Option<Guess>,
    /// The outlines of the faces. If the domain isn't complete, they are those of a
    /// larger polyhedron cut out by the elements found, unless there is a proof that
    /// there is no domain.
    pub outline: Vec<Rim>,
    /// Where that polyhedron meets the sphere, and which of those places are unfinished.
    pub openings: Vec<Opening>,
    /// Planes that would cut it next. What is outside any of them isn't in the domain.
    pub cuts: Vec<[f32; 4]>,
    /// The surfaces that those places are glued together into.
    pub surfaces: Surfaces,
    /// What takes the outside of each face into the domain, and its word.
    elements: Vec<(M, Word)>,
    /// The domain itself, if it is complete, and the elements of its faces.
    pub(crate) poly: Polyhedron,
    pub(crate) active: Vec<Element>,
    /// The faces, with how they are glued together. Some of the elements can be left out.
    pub faces: Vec<GluedFace>,
}

pub(crate) fn pack_spinor(s: &Spinor) -> [f32; 4] {
    [s[0].re as f32, s[0].im as f32, s[1].re as f32, s[1].im as f32]
}

pub(crate) fn pack(m: &M) -> [f32; 8] {
    let mut out = [0.0; 8];
    for i in 0..4 {
        out[2 * i] = m.0[i].re as f32;
        out[2 * i + 1] = m.0[i].im as f32;
    }
    out
}

impl Step {
    fn new(m: &M, word: &Word, words: &mut Packed) -> Step {
        let (t, v) = m.orbit_point();
        Step {
            // Rounded up by more than the float error of the shader's product, so
            // that a step never looks better than it is.
            row: [(t * (1.0 + 1e-6)) as f32, -v[0] as f32, -v[1] as f32, -v[2] as f32],
            m: pack(&m.inv()),
            word: words.add(word),
        }
    }
}

struct Closure {
    poly: Polyhedron,
    active: Vec<Element>,
    complete: bool,
    /// The origin is fixed, or nearly, by a non-trivial element.
    bad_base: bool,
    /// The last such element found.
    fixing: Option<Approx>,
    /// Proof that the group isn't discrete, if one came up.
    proof: Option<Proof>,
}

/// Shortens the generators, which should include inverses: x becomes sx or xs for
/// another generator s if that is shorter. The search would find the same elements,
/// but this way they are products of fewer long ones, so have less error.
///
/// If the group isn't discrete, this can go on until there is too much error. So the
/// generators from just before that are returned too, to look for a proof with.
fn shorten(gens: &[(Approx, Word)]) -> (Vec<(Approx, Word)>, Option<Vec<Approx>>) {
    let inverse = |g: &(Approx, Word)| (g.0.inv(), g.1.inverse());
    let product = |a: &(Approx, Word), b: &(Approx, Word)| (a.0.mul(&b.0), a.1.concat(&b.1));
    let mut out: Vec<(Approx, Word)> = vec![];
    for g in gens {
        if !out.iter().any(|h| h.0.m.inv().same(&g.0.m, 1e-9)) {
            out.push(g.clone());
        }
    }
    let mut before = None;
    for _ in 0..1000 {
        // The biggest cut each time, as every step adds to the error.
        let mut best: Option<(f64, usize, (Approx, Word))> = None;
        for i in 0..out.len() {
            for j in (0..out.len()).filter(|&j| j != i) {
                for s in [out[j].clone(), inverse(&out[j])] {
                    for x in [product(&s, &out[i]), product(&out[i], &s)] {
                        let ratio = x.0.cosh() / out[i].0.cosh();
                        if ratio < best.as_ref().map_or(1.0 - 1e-9, |b| b.0) {
                            best = Some((ratio, i, x));
                        }
                    }
                }
            }
        }
        match best {
            // With too much error to tell, it is kept, so that the error is noticed.
            Some((_, i, x)) if x.0.err <= MAX_ERROR && x.0.m.is_identity(1e-7 + x.0.err) => drop(out.remove(i)),
            Some((_, i, x)) => {
                if x.0.err > MAX_ERROR && before.is_none() {
                    before = Some(out.iter().flat_map(|g| [g.0, g.0.inv()]).collect());
                }
                out[i] = x;
            }
            None => break,
        }
    }
    // Each one is followed by its inverse.
    (out.iter().flat_map(|g| [g.clone(), inverse(g)]).collect(), before)
}

/// Stops early if there are more than `max_active` faces. The elements are those of the group
/// generated by the letters, moved by `base`.
fn close_up(gens: &[(Approx, Word)], letters: &[M], base: &Approx, max_active: usize) -> Closure {
    let mut poly = Polyhedron::new();
    let mut next_id = 0;
    let mut fixing: Option<Approx> = None;
    let proof = Cell::new(None);
    // The bound on the error grows with every product, soon far above the error itself. The
    // product of the letters has a much better bound, so it shows how much there really is.
    // It isn't used in place of m, as then the products of faces would no longer be exactly
    // the other faces, and they wouldn't fit together.
    let mut letters_left = MAX_LETTERS;
    let mut sharpen = |m: Approx, word: &Word| {
        let known = word.start().len();
        if m.err <= MAX_ELEMENT_ERROR || word.len() != known || known > letters_left {
            return m;
        }
        letters_left -= known;
        let again = base.inv().mul(&product(letters, word.start())).mul(base);
        let err = again.err + m.m.distance(&again.m);
        Approx { m: m.m, err: if err < m.err { err } else { m.err } }
    };
    let mut add = |poly: &mut Polyhedron, m: Approx, word: Word| {
        let m = sharpen(m, &word);
        let cosh = m.cosh();
        if cosh < MIN_COSH {
            if !m.m.is_identity(1e-6 + m.err) {
                fixing = Some(m);
            }
            return false;
        }
        for (m, word) in [(m.inv(), word.inverse()), (m, word)] {
            let e = Element::new(next_id, m, word);
            next_id += 1;
            if poly.is_cut_by(e.n, e.off) {
                // Checked now, as in a group that isn't discrete it is soon replaced by
                // shorter elements, with more error.
                let g = e.approx();
                let breaks = |(s, word): &(Approx, Word)| {
                    let either = |a: &Approx, b: &Approx| breaks_jorgensen(a, b) || breaks_jorgensen(b, a);
                    either(s, &g)
                        || (seems_to_break_jorgensen(&s.m, &g.m) || seems_to_break_jorgensen(&g.m, &s.m))
                            && [word, &e.word].iter().all(|w| w.len() == w.start().len())
                            && either(&product(letters, word.start()), &product(letters, e.word.start()))
                };
                if proof.get().is_none() && gens.iter().any(breaks) {
                    proof.set(Some(Proof::Jorgensen));
                }
                poly.cut(e);
            }
        }
        true
    };
    for (m, word) in gens {
        add(&mut poly, *m, word.clone());
    }

    let mut tested: HashSet<(u32, u32)> = HashSet::new();
    let mut complete = false;
    // Whether to try every product, as a last check.
    let mut every = false;
    // The polyhedron when all its elements could last be trusted.
    let mut trusted: Option<Vec<Face>> = None;
    let mut many = false;
    let (mut most_faces, mut collapsed) = (0, false);
    'search: for _ in 0..MAX_ROUNDS {
        let active = poly.active();
        let first_with_many = !many && active.len() > TRUSTED_FACES;
        many |= first_with_many;
        if first_with_many || active.iter().all(|e| e.err <= MAX_FACE_ERROR) {
            trusted = Some(poly.faces.clone());
        }
        // If most of the faces have gone, and there is too much error to trust the rest, it
        // won't find a domain. (When it does, there are never fewer faces than before by then.)
        // It may still find a proof, though rarely once there are many faces again.
        most_faces = most_faces.max(active.len());
        collapsed |= 2 * active.len() < most_faces && active.iter().any(|e| e.err > MAX_FACE_ERROR);
        if proof.get().is_some() || active.len() > if collapsed { MAX_COLLAPSED } else { max_active } {
            break;
        }
        let pairs = if every {
            (0..active.len()).flat_map(|i| (0..active.len()).map(move |j| (i, j))).collect()
        } else {
            poly.mismatches(&active)
        };
        let mut products: Vec<(f64, Approx, usize, usize)> = vec![];
        for (i, j) in pairs {
            if tested.insert((active[i].id, active[j].id)) {
                let m = active[i].approx().mul(&active[j].approx());
                products.push((m.cosh(), m, i, j));
            }
        }
        // Small displacements first: they cut the most, leaving less to do.
        products.sort_by(|a, b| a.0.total_cmp(&b.0));
        let mut changed = false;
        for (cosh, m, i, j) in products {
            let (n, off, _) = bisector(&m.m);
            if cosh < MIN_COSH || poly.is_cut_by(n, off) {
                changed |= add(&mut poly, m, active[i].word.concat(&active[j].word));
            }
        }
        if tested.len() > MAX_PRODUCTS {
            break;
        }
        if changed || !every {
            every = !changed;
            continue;
        }
        // The faces pair up. Check the copies of D around each edge.
        match poly.check_edges(&active) {
            Edges::Fit => {}
            Edges::Overlap(m, word) => {
                if add(&mut poly, m, word) {
                    continue;
                }
                break;
            }
            Edges::Unknown => break,
        }
        // Check the faces still generate the group: each generator
        // must reduce to the identity.
        for (g, word) in gens {
            let mut g = *g;
            let mut word = word.clone();
            for _ in 0..10_000 {
                let t = g.cosh();
                let best = active
                    .iter()
                    .map(|e| (e, e.approx().inv().mul(&g)))
                    .min_by(|a, b| a.1.cosh().total_cmp(&b.1.cosh()));
                match best {
                    Some((e, h)) if h.cosh() < t * (1.0 - 1e-9) => {
                        word = e.word.inverse().concat(&word);
                        g = h;
                    }
                    _ => break,
                }
            }
            if !g.m.is_identity(1e-5) && add(&mut poly, g, word) {
                continue 'search;
            }
        }
        complete = true;
        break;
    }
    drop(add);
    if !complete {
        // An element that nearly fixes the origin may also be only error.
        if fixing.is_some_and(|m| m.err > MAX_FACE_ERROR) {
            fixing = None;
        }
        if let Some(faces) = trusted.filter(|_| poly.active().iter().any(|e| e.err > MAX_FACE_ERROR)) {
            poly.faces = faces;
        }
    }
    let mut active = poly.active();
    active.sort_by(|a, b| a.cosh.total_cmp(&b.cosh));
    let bad_base = fixing.is_some();
    let complete = complete && !bad_base;
    Closure { poly, active, complete, bad_base, fixing, proof: proof.get() }
}

/// The points of D equivalent to a point on its boundary.
pub(crate) struct Cycle {
    pub points: Vec<V3>,
    /// Generators for the elements fixing the first point, by displacement.
    pub loops: Vec<(M, Word)>,
    /// Whether every point was found.
    pub closed: bool,
}

impl Cycle {
    /// Follows p through the face pairings until nothing new comes up.
    pub fn new(p: V3, active: &[Element], max: usize) -> Cycle {
        let mut nodes: Vec<(V3, M, Word)> = vec![(p, M::ID, Word::default())];
        let mut loops: Vec<(M, Word)> = vec![];
        let mut i = 0;
        while i < nodes.len() && nodes.len() < max {
            let (q, path, word) = nodes[i].clone();
            i += 1;
            for e in active {
                if (dot(e.n, q) - e.off).abs() > 1e-7 {
                    continue;
                }
                let next = e.m.inv().mul(&path);
                let next_word = e.word.inverse().concat(&word);
                let r = act_klein(&next, p);
                match nodes.iter().find(|n| dot(sub(n.0, r), sub(n.0, r)) < 1e-10) {
                    Some((_, other, other_word)) => {
                        let m = other.inv().mul(&next);
                        if !m.is_identity(1e-6) && !loops.iter().any(|f| f.0.same(&m, 1e-6)) {
                            loops.push((m, other_word.inverse().concat(&next_word)));
                        }
                    }
                    None => nodes.push((r, next, next_word)),
                }
            }
        }
        loops.sort_by(|a, b| a.0.orbit_point().0.total_cmp(&b.0.orbit_point().0));
        Cycle { closed: i == nodes.len(), points: nodes.into_iter().map(|n| n.0).collect(), loops }
    }
}

/// Finds parabolics fixing an ideal point of the domain.
fn cusp_elements(p: V3, active: &[Element]) -> Vec<(M, Word)> {
    let mut found = Cycle::new(p, active, 64).loops;
    found.retain(|(m, _)| m.disc().norm_sq() < 1e-10);
    // Enough for a pair of independent translations and their inverses.
    found.truncate(6);
    found
}

/// Adds points until there are `count`, or they run out, each as far as possible from
/// those already there.
fn spread(out: &mut Vec<Spinor>, from: &[Spinor], count: usize) {
    let gap = |a: &Spinor, b: &Spinor| (a[0] * b[1] - a[1] * b[0]).norm_sq();
    let mut gaps: Vec<f64> = from.iter().map(|p| out.iter().map(|q| gap(p, q)).fold(f64::INFINITY, f64::min)).collect();
    while out.len() < count {
        let Some(next) = (0..from.len()).max_by(|&a, &b| gaps[a].total_cmp(&gaps[b])) else { break };
        if gaps[next] < 1e-12 {
            break;
        }
        out.push(from[next]);
        for (g, p) in gaps.iter_mut().zip(from) {
            *g = g.min(gap(p, &from[next]));
        }
    }
}

/// A point u of the sphere, moved into D as the shader does it: s = γu.
struct Sample {
    s: Spinor,
    /// γ⁻¹.
    back: M,
}

impl Sample {
    /// None if it takes too long, as it always does for limit points.
    fn new(u: V3, faces: &[(f64, V3, M)]) -> Option<Sample> {
        let (mut s, mut g) = (from_sphere(u), M::ID);
        for _ in 0..200 {
            s = unit(s);
            let v = to_sphere(s);
            let (least, back) =
                faces.iter().map(|(t, w, back)| (t - dot(*w, v), back)).min_by(|a, b| a.0.total_cmp(&b.0))?;
            if least >= 1.0 - 1e-9 {
                return Some(Sample { s, back: g.inv() });
            }
            s = back.apply(s);
            g = back.mul(&g);
        }
        None
    }

    /// The squared distance from u to γ⁻¹t, times something that only depends on u.
    fn distance(&self, t: &Spinor) -> f64 {
        (self.s[0] * t[1] - self.s[1] * t[0]).norm_sq() / norm_sq(self.back.apply(*t))
    }
}

/// Limit points for the shader to measure from. The first few given are always kept.
///
/// The shader takes the distance from u to the limit set to be that to the nearest γ⁻¹t,
/// where t is one of these points. So they are chosen to make that right for a sample of
/// points u: each time, whichever is the most wrong gets its nearest limit point.
fn choose_points(fixed: Vec<Spinor>, keep: usize, active: &[Element], samples: usize) -> Vec<Spinor> {
    // More limit points. Those that matter most are just past the faces of D, so all
    // the faces get some.
    let mut all = fixed;
    if active.len() <= 20 {
        for a in active {
            all.extend(active.iter().flat_map(|b| a.m.mul(&b.m).limit_points()));
        }
    }
    let mut few = vec![];
    spread(&mut few, &all, 16);
    for a in active {
        all.extend(few.iter().map(|&t| unit(a.m.apply(t))));
    }

    let mut out = vec![];
    spread(&mut out, &all[..keep], MAX_POINTS / 2);
    let faces: Vec<(f64, V3, M)> = active
        .iter()
        .map(|e| {
            let (t, v) = e.m.orbit_point();
            (t, v, e.m.inv())
        })
        .collect();
    let samples: Vec<Sample> = (0..samples)
        .filter_map(|i| {
            // Evenly spread on the sphere, along a spiral.
            let z = 1.0 - (2 * i + 1) as f64 / samples as f64;
            let (y, x) = (i as f64 * PI * (3.0 - 5f64.sqrt())).sin_cos();
            let r = (1.0 - z * z).sqrt();
            Sample::new([r * x, r * y, z], &faces)
        })
        .collect();
    if !all.is_empty() {
        // For each sample, its nearest limit point, and how far that and the nearest
        // one chosen are.
        let mut found: Vec<(f64, &Spinor, f64)> = samples
            .iter()
            .map(|p| {
                let (d, t) = all.iter().map(|t| (p.distance(t), t)).min_by(|a, b| a.0.total_cmp(&b.0)).unwrap();
                (d, t, out.iter().map(|t| p.distance(t)).fold(f64::INFINITY, f64::min))
            })
            .collect();
        while out.len() < MAX_POINTS {
            let worst = found.iter().max_by(|a, b| (a.2 / a.0).total_cmp(&(b.2 / b.0)));
            let Some(&(_, &t, _)) = worst.filter(|w| w.2 > 1.05 * w.0) else { break };
            out.push(t);
            for (f, p) in found.iter_mut().zip(&samples) {
                f.2 = f.2.min(p.distance(&t));
            }
        }
    }
    // Some more, for where there were no samples.
    spread(&mut out, &all, MIN_POINTS);
    out
}

/// The matrix taking the origin a distance d towards the unit vector n.
fn translation(n: V3, d: f64) -> M {
    // cosh(d/2) + sinh(d/2) n·σ, in the convention of `orbit_point`.
    let (ch, sh) = ((d / 2.0).cosh(), (d / 2.0).sinh());
    M([c(ch + sh * n[2], 0.0), c(sh * n[0], -sh * n[1]), c(sh * n[0], sh * n[1]), c(ch - sh * n[2], 0.0)])
}

impl Domain {
    pub fn build(input: &[M]) -> Domain {
        let mut domain = Domain::search(input);
        domain.faces = faces(&domain.elements, domain.complete, domain.is_infinite());
        domain
    }

    /// Whether it has places drawn as unfinished. Only a group that looks geometrically infinite does.
    pub fn is_infinite(&self) -> bool {
        !self.cuts.is_empty() || self.unfinished() > 0
    }

    /// How many of the openings are unfinished. They come first.
    pub fn unfinished(&self) -> usize {
        self.openings.iter().filter(|o| o.unfinished[0] > 0.0).count()
    }

    pub(crate) fn search(input: &[M]) -> Domain {
        Domain::search_for(input, true)
    }

    /// Whether the search finishes, which is much quicker to find on its own.
    pub(crate) fn finishes(input: &[M]) -> bool {
        Domain::search_for(input, false).complete
    }

    /// If not all of it is needed, it only has whether it is complete.
    fn search_for(input: &[M], all: bool) -> Domain {
        let longest = if all { LONG } else { QUICK };
        let given: Vec<_> = symmetric_generators(input).iter().map(|g| (Approx::rounded(g.m), Word::letter(g.label as u8))).collect();
        let (gens, before) = shorten(&given);
        // If the entries are huge, the determinant is only rounding error, and the
        // generator may have been left out as singular.
        let has_det = |m: &M| {
            let det = m.det().norm_sq().sqrt();
            det.is_finite() && 8.0 * f64::EPSILON * m.size().powi(2) <= 1e-3 * det.max(1e-10)
        };
        let not_discrete = |proof: Proof| {
            if !all {
                return Domain::default();
            }
            let (points, letters) = match limits(input) {
                Limits::Few(points) => (points, vec![]),
                Limits::Many(letters) => (vec![], letters),
            };
            let points = points.iter().map(pack_spinor).collect();
            Domain { proof: Some(proof), points, letters, base: pack(&M::ID), ..Domain::default() }
        };
        if input.iter().all(has_det) {
            let given: Vec<Approx> = given.iter().map(|g| g.0).collect();
            let proof = find_dense_translations(&given).or_else(|| find_proof_in_words(&before?, longest));
            if let Some(proof) = proof {
                return not_discrete(proof);
            }
        }
        // Written so that NaN counts as too much error.
        let within = |max: f64| gens.iter().all(|g| g.0.err <= max) && input.iter().all(has_det);
        if !within(MAX_ROUGH_ERROR) {
            return Domain { imprecise: true, base: pack(&M::ID), ..Domain::default() };
        }
        let imprecise = !within(MAX_ERROR);
        // If there is a proof already, there is no domain to look for.
        let plain: Vec<Approx> = gens.iter().map(|g| g.0).collect();
        let proof = if imprecise { None } else { find_proof_in_words(&plain, longest) };
        if !all && (imprecise || proof.is_some()) {
            return Domain::default();
        }
        let max_active = if imprecise || proof.is_some() { MAX_ROUGH_FACES } else { MAX_ACTIVE };
        // The origin first, as it is usually the most symmetric choice. It can't be
        // used if an element fixes it, and then other points are tried.
        const BASES: [(V3, f64); 5] = [
            ([0.0, 0.0, 1.0], 0.0),
            ([0.48, 0.6, 0.64], 0.35),
            ([-0.64, 0.48, -0.6], 0.5),
            ([0.6, -0.64, -0.48], 0.27),
            ([-0.36, -0.48, 0.8], 0.63),
        ];
        let letters: Vec<M> = input.iter().map(|g| g.normalized().unwrap_or(M::ID)).flat_map(|m| [m, m.inv()]).collect();
        let mut first: Option<(Closure, Approx)> = None;
        for (n, d) in BASES {
            let base = Approx::rounded(translation(n, d));
            let moved: Vec<_> = gens.iter().map(|(g, w)| (base.inv().mul(g).mul(&base), w.clone())).collect();
            let closure = close_up(&moved, &letters, &base, max_active);
            let done = closure.complete || !closure.bad_base || closure.proof.is_some();
            if done || first.is_none() {
                first = Some((closure, base));
            }
            if done {
                break;
            }
        }
        let (mut closure, base) = first.unwrap();
        if imprecise {
            closure.complete = false;
            return Domain { imprecise, ..Domain::from_closure(closure, base.m, true) };
        }
        if !all {
            return Domain { complete: closure.complete, ..Domain::default() };
        }
        let known: Vec<Approx> =
            closure.active.iter().map(Element::approx).chain(closure.fixing).map(|g| base.mul(&g).mul(&base.inv())).collect();
        let proof = if closure.complete { None } else { proof.or(closure.proof).or_else(|| find_proof(&plain, &known)) };
        if let Some(proof) = proof {
            return not_discrete(proof);
        }
        let undecided = !closure.complete && !closure.bad_base;
        // One of each pair of inverses.
        let pair: Vec<Approx> = plain.iter().step_by(2).copied().collect();
        let class = closure.complete.then(|| classify(&closure.poly, &closure.active, &pair, closure.poly.is_inside_ball()));
        let faces: Vec<(f64, V3)> = closure.active.iter().map(|e| e.m.orbit_point()).collect();
        let mut domain = Domain { class, ..Domain::from_closure(closure, base.m, false) };
        if undecided {
            // If nothing is missing, it is only rounding errors or the limit on faces that stopped the
            // search. Those without an arc have more than 1 there.
            let fits = domain.cuts.is_empty() && domain.openings.iter().all(|o| o.unfinished[0] == 0.0);
            let is_open = domain.openings.iter().any(|o| o.arc[3] <= 1.0);
            domain.guess = if fits { Some(Guess::GeometricallyFinite) } else { guess(&pair, &faces, is_open) };
        }
        // The places that are drawn as unfinished are where it looks geometrically infinite, so there are some
        // exactly when that is the guess. Otherwise what is missing is too small to matter, or there may not
        // be a domain at all.
        if !domain.guess.is_some_and(Guess::is_infinite) {
            domain.cuts.clear();
            domain.openings.iter_mut().for_each(|o| o.unfinished[0] = 0.0);
        }
        domain
    }

    fn from_closure(Closure { poly, mut active, complete, bad_base, .. }: Closure, base: M, rough: bool) -> Domain {
        if rough {
            active.truncate(MAX_ROUGH_FACES);
        }
        let mut words = Packed::default();
        let mut steps: Vec<Step> = active.iter().map(|e| Step::new(&e.m, &e.word, &mut words)).collect();
        let face_count = steps.len();

        let full = complete && poly.is_inside_ball();

        // Limit points. A cusp of D is the nearest one to the part of D around it, however
        // close, so those are always kept.
        let mut points: Vec<Spinor> = vec![];
        let mut shortcuts: Vec<(M, Word)> = vec![];
        for p in poly.ideal_points(1e-7) {
            let elements = cusp_elements(p, &active);
            if !elements.is_empty() {
                points.push(from_sphere(p));
                shortcuts.extend(elements);
            }
        }
        let cusp_count = points.len();
        for a in &active {
            points.extend(a.m.limit_points());
        }
        let points = choose_points(points, cusp_count, &active, if full { 0 } else { SAMPLES });

        // Near the fixed point of a (nearly) parabolic element, reaching D takes
        // many repeats of it. Its powers do that in few steps.
        for e in &active {
            if e.m.disc().norm_sq() < 0.1 {
                shortcuts.push((e.m, e.word.clone()));
            }
        }
        let max_steps = if rough { MAX_ROUGH_STEPS } else { face_count + MAX_SHORTCUTS };
        let mut seen: Vec<M> = active.iter().map(|e| e.m).collect();
        'shortcuts: for (m, word) in shortcuts {
            for (mut m, mut word) in [(m.inv(), word.inverse()), (m, word)] {
                for _ in 0..12 {
                    if m.orbit_point().0 > MAX_POWER_COSH {
                        break;
                    }
                    if !seen.iter().any(|s| s.same(&m, 1e-6)) {
                        if steps.len() >= max_steps {
                            break 'shortcuts;
                        }
                        seen.push(m);
                        steps.push(Step::new(&m, &word, &mut words));
                    }
                    word = word.concat(&word);
                    m = m.mul(&m);
                }
            }
        }

        let surfaces = if !rough && !bad_base { surfaces(&active) } else { Surfaces::default() };
        Domain {
            grid: grid(&steps, face_count),
            cancellations: cancellations(&words.0, &steps[..face_count].iter().map(|s| s.word).collect::<Vec<_>>()),
            steps,
            words: words.0,
            face_count,
            points: points.iter().map(pack_spinor).collect(),
            base: pack(&base),
            complete,
            full,
            cusp_count,
            outline: if !rough && !bad_base { poly.outline() } else { vec![] },
            cuts: if !complete && !rough && !bad_base { poly.next_cuts(&active) } else { vec![] },
            openings: surfaces.openings(),
            surfaces,
            elements: active.iter().map(|e| (e.m.inv(), e.word.clone())).collect(),
            poly,
            active,
            faces: vec![],
            letters: vec![],
            proof: None,
            imprecise: false,
            class: None,
            guess: None,
        }
    }
}
