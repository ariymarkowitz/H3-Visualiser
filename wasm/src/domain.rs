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

use crate::discrete::{find_proof, find_proof_in_words, Proof};
use crate::math::*;
use crate::tree::symmetric_generators;
use std::{collections::HashSet, f64::consts::PI};

const PLANE_EPS: f64 = 1e-10;
/// Faces that only just reach into the ball are treated as missing it. Faces
/// through an ideal vertex touch the ball there without cutting it.
const BALL_EPS: f64 = 1e-8;
/// Elements moving the origin less than this mean the origin is a bad base point.
const MIN_COSH: f64 = 1.0 + 2e-4;
/// Many more than this, and rounding errors in long words can spoil the domain of a
/// geometrically infinite group.
const MAX_ACTIVE: usize = 90;
const MAX_PRODUCTS: usize = 60_000;
/// Geometrically finite groups take far fewer rounds than this.
const MAX_ROUNDS: usize = 60;
/// The most copies of D to look for around an edge.
const MAX_CYCLE: usize = 400;
/// Limits on what is sent to the shader.
const MAX_STEPS: usize = 192;
const MAX_POINTS: usize = 64;
/// How many limit points to choose those from.
const MAX_CANDIDATES: usize = 2000;
/// If the group isn't discrete there is no true picture, so it is kept cheap.
const MAX_ROUGH_FACES: usize = 20;
const MAX_ROUGH_STEPS: usize = 32;
/// The most a sped-up step may move the origin (as cosh), to suit f32.
const MAX_POWER_COSH: f64 = 1e5;

/// Letters 0..4 are g₁, g₁⁻¹, g₂, g₂⁻¹, so x ^ 1 is the inverse of x.
type Word = Vec<u8>;
const MAX_WORD: usize = 2048;

fn concat(a: &Word, b: &Word) -> Word {
    let mut out = a.clone();
    for &x in b {
        if out.last() == Some(&(x ^ 1)) {
            out.pop();
        } else if out.len() < MAX_WORD {
            out.push(x);
        }
    }
    out
}

fn inverse_word(a: &Word) -> Word {
    a.iter().rev().map(|x| x ^ 1).collect()
}

#[derive(Clone, Debug)]
struct Element {
    id: u32,
    m: M,
    word: Word,
    cosh: f64,
    /// The half-space nearer to o is n·x <= off, in the Klein model.
    n: V3,
    off: f64,
}

impl Element {
    fn new(id: u32, m: M, word: Word) -> Element {
        let (n, off, cosh) = bisector(&m);
        Element { id, m, word, cosh, n, off }
    }
}

fn bisector(m: &M) -> (V3, f64, f64) {
    let (t, v) = m.orbit_point();
    let len = dot(v, v).sqrt();
    (scale(v, 1.0 / len), (t - 1.0) / len, t)
}

struct Face {
    /// None for the faces of the box that D is cut from.
    element: Option<Element>,
    n: V3,
    off: f64,
    polygon: Vec<V3>,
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
fn clip_to_ball(a: V3, b: V3) -> Option<(V3, V3)> {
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
fn act_klein(m: &M, x: V3) -> V3 {
    // (t, v) corresponds to the Hermitian matrix [[t + z, x - iy], [x + iy, t - z]]
    // up to the sign convention of `orbit_point`, and m acts by h -> m h m*.
    let h = M([c(1.0 + x[2], 0.0), c(x[0], -x[1]), c(x[0], x[1]), c(1.0 - x[2], 0.0)]);
    let star = M([m.0[0].conj(), m.0[2].conj(), m.0[1].conj(), m.0[3].conj()]);
    let [p, q, _, s] = m.mul(&h).mul(&star).0;
    let t = p.re + s.re;
    [2.0 * q.re / t, -2.0 * q.im / t, (p.re - s.re) / t]
}

struct Polyhedron {
    faces: Vec<Face>,
}

enum Edges {
    Fit,
    /// An element that takes D to a copy overlapping it.
    Overlap(M, Word),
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
                let mut m = M::ID;
                let mut word = vec![];
                let mut cross = first;
                let mut closed = false;
                for _ in 0..MAX_CYCLE {
                    m = m.mul(&cross.m);
                    word = concat(&word, &cross.word);
                    if m.is_identity(1e-5) {
                        closed = true;
                        break;
                    }
                    let (n, off, cosh) = bisector(&m);
                    if cosh < MIN_COSH || self.is_cut_by(n, off) {
                        return Edges::Overlap(m, word);
                    }
                    let back = cross.m.inv();
                    x = act_klein(&back, x);
                    let next = active.iter().find(|e| (dot(e.n, x) - e.off).abs() < 1e-7 && !e.m.same(&back, 1e-6));
                    match next {
                        Some(e) => cross = e,
                        None => return Edges::Unknown,
                    }
                }
                if !closed {
                    return Edges::Unknown;
                }
            }
        }
        Edges::Fit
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

    /// Points where the polyhedron's edges touch the sphere without crossing it.
    /// Any cusp on the boundary of D is one of these.
    fn ideal_points(&self) -> Vec<V3> {
        let mut out: Vec<V3> = vec![];
        let mut add = |p: V3| {
            let r = dot(p, p).sqrt();
            if (r - 1.0).abs() < 1e-7 {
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

/// One element for the shader to apply. Matches `Step` in limit.wgsl.
#[repr(C)]
#[derive(Clone, Copy, Debug)]
pub struct Step {
    /// (T, -V) for the orbit point of the face: its product with (1, u) is the
    /// inverse of the derivative of the element at u.
    pub row: [f32; 4],
    /// The element, taking points outside the face closer to o.
    pub m: [f32; 8],
    /// Two bits per letter of the inverse, first letter lowest; then the number of
    /// letters given, and 1 if there are more.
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
    /// Spinors of limit points spread over the limit set.
    pub points: Vec<[f32; 4]>,
    /// The change of base point: the domain is for base⁻¹ G base.
    pub base: [f32; 8],
    /// Whether the face pairing closed up, so the group is discrete.
    pub complete: bool,
    /// Whether the limit set is the whole sphere.
    pub full: bool,
    pub cusp_count: usize,
    /// Proof that the group isn't discrete, if one was found.
    pub proof: Option<Proof>,
    /// The outlines of the faces. If the domain isn't complete, they are those of a
    /// larger polyhedron cut out by the elements found, unless there is a proof that
    /// there is no domain.
    pub outline: Vec<Rim>,
}

fn pack(m: &M) -> [f32; 8] {
    let mut out = [0.0; 8];
    for i in 0..4 {
        out[2 * i] = m.0[i].re as f32;
        out[2 * i + 1] = m.0[i].im as f32;
    }
    out
}

impl Step {
    fn new(m: &M, word: &Word) -> Step {
        let (t, v) = m.orbit_point();
        let mut bits = [0u32; 2];
        for (i, &x) in word.iter().take(32).enumerate() {
            bits[i / 16] |= (x as u32) << (2 * (i % 16));
        }
        Step {
            // Rounded up by more than the float error of the shader's product, so
            // that a step never looks better than it is.
            row: [(t * (1.0 + 1e-6)) as f32, -v[0] as f32, -v[1] as f32, -v[2] as f32],
            m: pack(&m.inv()),
            word: [bits[0], bits[1], word.len().min(32) as u32, (word.len() > 32) as u32],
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
    fixing: Option<M>,
}

/// Stops early if there are more than `max_active` faces.
fn close_up(gens: &[(M, Word)], max_active: usize) -> Closure {
    let mut poly = Polyhedron::new();
    let mut next_id = 0;
    let mut fixing: Option<M> = None;
    let mut add = |poly: &mut Polyhedron, m: M, word: Word| {
        let cosh = m.orbit_point().0;
        if cosh < MIN_COSH {
            if !m.is_identity(1e-6) {
                fixing = Some(m);
            }
            return false;
        }
        for (m, word) in [(m.inv(), inverse_word(&word)), (m, word)] {
            let e = Element::new(next_id, m, word);
            next_id += 1;
            if poly.is_cut_by(e.n, e.off) {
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
    'search: for _ in 0..MAX_ROUNDS {
        let active = poly.active();
        if active.len() > max_active {
            break;
        }
        let pairs = if every {
            (0..active.len()).flat_map(|i| (0..active.len()).map(move |j| (i, j))).collect()
        } else {
            poly.mismatches(&active)
        };
        let mut products: Vec<(f64, M, usize, usize)> = vec![];
        for (i, j) in pairs {
            if tested.insert((active[i].id, active[j].id)) {
                let m = active[i].m.mul(&active[j].m);
                products.push((m.orbit_point().0, m, i, j));
            }
        }
        // Small displacements first: they cut the most, leaving less to do.
        products.sort_by(|a, b| a.0.total_cmp(&b.0));
        let mut changed = false;
        for (cosh, m, i, j) in products {
            let (n, off, _) = bisector(&m);
            if cosh < MIN_COSH || poly.is_cut_by(n, off) {
                changed |= add(&mut poly, m, concat(&active[i].word, &active[j].word));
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
                let (t, _) = g.orbit_point();
                let best = active
                    .iter()
                    .map(|e| (e, e.m.inv().mul(&g)))
                    .min_by(|a, b| a.1.orbit_point().0.total_cmp(&b.1.orbit_point().0));
                match best {
                    Some((e, h)) if h.orbit_point().0 < t * (1.0 - 1e-9) => {
                        word = concat(&inverse_word(&e.word), &word);
                        g = h;
                    }
                    _ => break,
                }
            }
            if !g.is_identity(1e-5) && add(&mut poly, g, word) {
                continue 'search;
            }
        }
        complete = true;
        break;
    }
    drop(add);
    let mut active = poly.active();
    active.sort_by(|a, b| a.cosh.total_cmp(&b.cosh));
    let bad_base = fixing.is_some();
    let complete = complete && !bad_base;
    Closure { poly, active, complete, bad_base, fixing }
}

/// Finds the parabolics fixing an ideal point of the domain, by following it
/// around the face pairings until it comes back.
fn cusp_elements(p: V3, active: &[Element]) -> Vec<(M, Word)> {
    let mut nodes: Vec<(V3, M, Word)> = vec![(p, M::ID, vec![])];
    let mut found: Vec<(M, Word)> = vec![];
    let mut i = 0;
    while i < nodes.len() && nodes.len() < 64 {
        let (q, path, word) = nodes[i].clone();
        i += 1;
        for e in active {
            if (dot(e.n, q) - e.off).abs() > 1e-7 {
                continue;
            }
            let next = e.m.inv().mul(&path);
            let next_word = concat(&inverse_word(&e.word), &word);
            let r = to_sphere(unit(next.apply(from_sphere(p))));
            match nodes.iter().find(|n| dot(sub(n.0, r), sub(n.0, r)) < 1e-10) {
                Some((_, other, other_word)) => {
                    let m = other.inv().mul(&next);
                    if !m.is_identity(1e-6) && m.disc().norm_sq() < 1e-10 && !found.iter().any(|f| f.0.same(&m, 1e-6)) {
                        found.push((m, concat(&inverse_word(other_word), &next_word)));
                    }
                }
                None => nodes.push((r, next, next_word)),
            }
        }
    }
    found.sort_by(|a, b| a.0.orbit_point().0.total_cmp(&b.0.orbit_point().0));
    // Enough for a pair of independent translations and their inverses.
    found.truncate(6);
    found
}

/// Picks up to `max` spread out points, keeping the first `keep`.
fn spread(points: &[Spinor], keep: usize, max: usize) -> Vec<Spinor> {
    let gap = |a: &Spinor, b: &Spinor| (a[0] * b[1] - a[1] * b[0]).norm_sq();
    let mut out: Vec<Spinor> = vec![];
    let mut gaps = vec![f64::INFINITY; points.len()];
    for k in 0..max.min(points.len()) {
        let next = if k < keep {
            k
        } else {
            (0..points.len()).max_by(|&a, &b| gaps[a].total_cmp(&gaps[b])).unwrap()
        };
        if gaps[next] < 1e-12 {
            if k < keep { continue } else { break }
        }
        out.push(points[next]);
        for (g, p) in gaps.iter_mut().zip(points) {
            *g = g.min(gap(p, &points[next]));
        }
    }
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
        let gens: Vec<(M, Word)> = symmetric_generators(input).iter().map(|g| (g.m, vec![g.label as u8])).collect();
        // If there is a proof already, there is no domain to look for.
        let plain: Vec<M> = gens.iter().map(|g| g.0).collect();
        let proof = find_proof_in_words(&plain);
        let max_active = if proof.is_some() { MAX_ROUGH_FACES } else { MAX_ACTIVE };
        // The origin first, as it is usually the most symmetric choice. It can't be
        // used if an element fixes it, and then other points are tried.
        const BASES: [(V3, f64); 5] = [
            ([0.0, 0.0, 1.0], 0.0),
            ([0.48, 0.6, 0.64], 0.35),
            ([-0.64, 0.48, -0.6], 0.5),
            ([0.6, -0.64, -0.48], 0.27),
            ([-0.36, -0.48, 0.8], 0.63),
        ];
        let mut first: Option<(Closure, M)> = None;
        for (n, d) in BASES {
            let base = translation(n, d);
            let moved: Vec<_> = gens.iter().map(|(m, w)| (base.inv().mul(m).mul(&base), w.clone())).collect();
            let closure = close_up(&moved, max_active);
            let done = closure.complete || !closure.bad_base;
            if done || first.is_none() {
                first = Some((closure, base));
            }
            if done {
                break;
            }
        }
        let (closure, base) = first.unwrap();
        let mut known: Vec<M> = closure.active.iter().map(|e| base.mul(&e.m).mul(&base.inv())).collect();
        known.extend(&closure.fixing.map(|m| base.mul(&m).mul(&base.inv())));
        let proof = if closure.complete { None } else { proof.or_else(|| find_proof(&plain, &known)) };
        Domain { proof, ..Domain::from_closure(closure, base, proof.is_some()) }
    }

    fn from_closure(Closure { poly, mut active, complete, bad_base, .. }: Closure, base: M, indiscrete: bool) -> Domain {
        if indiscrete {
            active.truncate(MAX_ROUGH_FACES);
        }
        let mut steps: Vec<Step> = active.iter().map(|e| Step::new(&e.m, &e.word)).collect();
        let face_count = steps.len();

        // Limit points. The nearest one matters most close to a cusp of D, so
        // those are always kept.
        let mut points: Vec<Spinor> = vec![];
        let mut shortcuts: Vec<(M, Word)> = vec![];
        for p in poly.ideal_points() {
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
        'products: for a in &active {
            for b in &active {
                points.extend(a.m.mul(&b.m).limit_points());
                if points.len() > MAX_CANDIDATES / 2 {
                    break 'products;
                }
            }
        }
        // Then their images, a generation at a time.
        let mut i = 0;
        while i < points.len() && points.len() < MAX_CANDIDATES {
            for a in active.iter().take(16) {
                points.push(unit(a.m.apply(points[i])));
            }
            i += 1;
        }
        let points = spread(&points, cusp_count.min(32), MAX_POINTS);

        // Near the fixed point of a (nearly) parabolic element, reaching D takes
        // many repeats of it. Its powers do that in few steps.
        for e in &active {
            if e.m.disc().norm_sq() < 0.1 {
                shortcuts.push((e.m, e.word.clone()));
            }
        }
        let max_steps = if indiscrete { MAX_ROUGH_STEPS } else { MAX_STEPS };
        let mut seen: Vec<M> = active.iter().map(|e| e.m).collect();
        'shortcuts: for (m, word) in shortcuts {
            for (mut m, mut word) in [(m.inv(), inverse_word(&word)), (m, word)] {
                for _ in 0..12 {
                    if m.orbit_point().0 > MAX_POWER_COSH {
                        break;
                    }
                    if !seen.iter().any(|s| s.same(&m, 1e-6)) {
                        if steps.len() >= max_steps {
                            break 'shortcuts;
                        }
                        seen.push(m);
                        steps.push(Step::new(&m, &word));
                    }
                    word = concat(&word, &word);
                    m = m.mul(&m);
                }
            }
        }

        let reach = poly.faces.iter().flat_map(|f| &f.polygon).map(|&p| dot(p, p)).fold(0.0, f64::max);
        Domain {
            steps,
            face_count,
            points: points
                .iter()
                .map(|s| [s[0].re as f32, s[0].im as f32, s[1].re as f32, s[1].im as f32])
                .collect(),
            base: pack(&base),
            complete,
            full: complete && face_count > 0 && reach.sqrt() < 1.0 + 1e-6,
            cusp_count,
            outline: if !indiscrete && !bad_base { poly.outline() } else { vec![] },
            proof: None,
        }
    }
}
