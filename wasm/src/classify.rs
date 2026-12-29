//! Works out what kind of group has a given (finite-sided) Dirichlet domain D.
//!
//! The faces of D come from elements that generate the group, so anything they all
//! preserve is preserved by the group. The rest is read from D:
//! - Every element of finite order is conjugate to a rotation about an edge of D, or a
//!   half turn about a line inside a face.
//! - Every parabolic fixed point can be moved to an ideal point of D.
//! - The group has finite volume exactly when D only meets the sphere in points.
//!
//! Groups on two generators have more to go on. If such a group is torsion-free and
//! has infinite volume, and isn't elementary, it is free (Jaco and Shalen). Then:
//! - If it has no parabolics it is a Schottky group (Maskit).
//! - If the commutator of the generators is parabolic it is a punctured torus group. It
//!   is quasifuchsian if there are no other parabolics up to conjugacy; there can be
//!   at most two others, one for each end.

use crate::domain::*;
use crate::math::*;
use std::f64::consts::PI;

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Class {
    /// The rough type.
    pub name: &'static str,
    /// Finer information, as labels and values.
    pub details: Vec<(&'static str, String)>,
}

/// With more error than this, a cusp may be missed, so anything close to one counts
/// against being sure.
const MAX_CUSP_ERROR: f64 = 1e-8;
const MAX_ORDER: u32 = 1000;

fn near(a: V3, b: V3) -> bool {
    dot(sub(a, b), sub(a, b)) < 1e-10
}

fn list(orders: &[u32]) -> String {
    let names: Vec<String> = orders.iter().map(|&n| if n == 0 { "∞".into() } else { n.to_string() }).collect();
    names.join(", ")
}

fn lcm(a: u32, b: u32) -> u32 {
    let gcd = |mut a: u32, mut b: u32| {
        while b > 0 {
            (a, b) = (b, a % b);
        }
        a
    };
    a / gcd(a, b) * b
}

fn is_parabolic(m: &M) -> bool {
    m.disc().norm_sq() < 1e-14 && !m.is_identity(1e-6)
}

/// The order of a rotation.
fn order(m: &M) -> Option<u32> {
    let tr = m.trace();
    if tr.im.abs() > 1e-6 || tr.re.abs() >= 2.0 || is_parabolic(m) {
        return None;
    }
    order_of_turn((tr.re / 2.0).acos() / PI)
}

/// The least n where n times the turn is whole.
fn order_of_turn(turn: f64) -> Option<u32> {
    (1..=MAX_ORDER).find(|&n| (turn * n as f64 - (turn * n as f64).round()).abs() < 1e-4)
}

fn axis(m: &M) -> [V3; 2] {
    m.fixed_points().map(to_sphere)
}

fn same_pair(a: [V3; 2], b: [V3; 2]) -> bool {
    (near(a[0], b[0]) && near(a[1], b[1])) || (near(a[0], b[1]) && near(a[1], b[0]))
}

/// The elements given, then products of two, then commutators.
fn combinations(gens: &[M]) -> Vec<M> {
    let mut out = gens.to_vec();
    let pairs = || gens.iter().flat_map(|a| gens.iter().map(move |b| (a, b)));
    out.extend(pairs().map(|(a, b)| a.mul(b)));
    out.extend(pairs().map(|(a, b)| a.mul(b).mul(&a.inv()).mul(&b.inv())));
    out.retain(|m| !m.is_identity(1e-6));
    out
}

/// The name of the group, if it is finite.
fn finite(gens: &[M]) -> Option<String> {
    if gens.is_empty() {
        return Some("trivial".into());
    }
    let orders: Vec<u32> = gens.iter().map(order).collect::<Option<_>>()?;
    let axes: Vec<[V3; 2]> = gens.iter().map(axis).collect();
    if axes.iter().all(|&a| same_pair(a, axes[0])) {
        return Some(format!("cyclic, order {}", orders.into_iter().fold(1, lcm)));
    }

    // Otherwise it is finite if the axes meet at a point, which is fixed. Find it from
    // the first axis and the one least like it.
    let gap = |a: &[V3; 2]| a.iter().map(|&p| axes[0].map(|q| dot(sub(p, q), sub(p, q)))).map(|[x, y]| x.min(y)).fold(f64::INFINITY, f64::min);
    let ([a, a2], [b, b2]) = (axes[0], *axes.iter().max_by(|x, y| gap(x).total_cmp(&gap(y))).unwrap());
    let (u, v, w) = (sub(a2, a), sub(b2, b), sub(a, b));
    let bottom = dot(u, u) * dot(v, v) - dot(u, v).powi(2);
    let t = (dot(u, v) * dot(v, w) - dot(v, v) * dot(u, w)) / bottom;
    let centre = lerp(a, a2, t);
    if !(dot(centre, centre) < 1.0 - 1e-9) || !gens.iter().all(|g| near(act_klein(g, centre), centre)) {
        return None;
    }

    // Any with more than 60 elements is dihedral.
    let mut elements = vec![M::ID];
    let mut i = 0;
    while i < elements.len() && elements.len() <= 60 {
        for g in gens {
            let m = elements[i].mul(g);
            if !elements.iter().any(|e| e.same(&m, 1e-5)) {
                elements.push(m);
            }
        }
        i += 1;
    }
    let count = elements.len() as u32;
    // Two neighbouring half turns of a dihedral group give its smallest rotation.
    let most = combinations(gens).iter().chain(&elements[1..]).filter_map(order).max()?;
    Some(match count {
        4 => "Klein four-group".into(),
        12 if most == 3 => "tetrahedral, order 12".into(),
        24 if most == 4 => "octahedral, order 24".into(),
        60 if most == 5 => "icosahedral, order 60".into(),
        _ => format!("dihedral, order {}", 2 * most),
    })
}

/// The number of independent translations (up to 2) and the order of the group of
/// rotation parts, for a discrete group of parabolics and rotations fixing p.
fn stabiliser(p: V3, gens: &[M]) -> (usize, u32) {
    // This takes p to infinity, where the elements act by z -> a²z + ab.
    let [z, w] = from_sphere(p);
    let k = M([z.conj(), w.conj(), -w, z]);
    let mut translations: Vec<C> = vec![];
    for m in combinations(gens) {
        let [a, b, ..] = k.mul(&m).mul(&k.inv()).0;
        if (a * a - c(1.0, 0.0)).norm_sq() < 1e-12 && b.norm_sq() > 1e-10 {
            translations.push(a * b);
        }
    }
    let turns = gens.iter().filter_map(order).fold(1, lcm);
    let Some(&first) = translations.first() else { return (0, turns) };
    let independent = |t: &C| (first.conj() * *t).im.abs() > 1e-5 * (first.norm_sq() * t.norm_sq()).sqrt();
    (1 + translations.iter().any(independent) as usize, turns)
}

/// The name of the group, if it is infinite but preserves a point or a pair of points
/// of the sphere.
fn elementary(gens: &[M]) -> Option<String> {
    let all = combinations(gens);
    let g = all.iter().find(|m| order(m).is_none())?;
    let ends = axis(g);
    if is_parabolic(g) {
        let p = ends[0];
        if !gens.iter().all(|m| near(act_klein(m, p), p)) {
            return None;
        }
        return Some(match stabiliser(p, gens) {
            (1, 1) => "ℤ, parabolic".into(),
            (1, _) => "infinite dihedral, parabolic".into(),
            (_, 1) => "ℤ², parabolic".into(),
            (_, 2) => "Euclidean (2, 2, 2, 2)".into(),
            (_, 3) => "Euclidean triangle group (3, 3, 3)".into(),
            (_, 4) => "Euclidean triangle group (2, 4, 4)".into(),
            _ => "Euclidean triangle group (2, 3, 6)".into(),
        });
    }
    let image = |m: &M| ends.map(|p| act_klein(m, p));
    if !gens.iter().all(|m| same_pair(image(m), ends)) {
        return None;
    }
    let swaps = gens.iter().any(|m| near(image(m)[0], ends[1]));
    let turns = all.iter().filter(|m| near(image(m)[0], ends[0])).filter_map(order).fold(1, lcm);
    Some(match (swaps, turns) {
        (false, 1) => "ℤ, loxodromic".into(),
        (false, n) => format!("ℤ × ℤ/{n}, loxodromic"),
        (true, 1) => "infinite dihedral, loxodromic".into(),
        (true, n) => format!("preserves a line, with rotations of order {n} about it"),
    })
}

/// A rotation in the group: two points on its axis, and the order of the group of
/// rotations about that.
type Cone = (V3, V3, u32);

/// Every rotation up to conjugacy, some more than once. None if that isn't clear.
fn cones(poly: &Polyhedron, active: &[Element]) -> Option<Vec<Cone>> {
    let mut out = vec![];
    for e in active {
        if order(&e.m) == Some(2) {
            let [a, b] = axis(&e.m);
            out.push((a, b, 2));
        }
    }
    for f in &poly.faces {
        let Some(first) = &f.element else { continue };
        for (i, &a) in f.polygon.iter().enumerate() {
            let Some((a, b)) = clip_to_ball(a, f.polygon[(i + 1) % f.polygon.len()]) else { continue };
            // Not the middle, as a half turn could swap the ends. Go around the edge as
            // in `check_edges`, counting the copies of D that see the same point here.
            let start = lerp(a, b, 0.41);
            let (mut x, mut m, mut cross) = (start, M::ID, first);
            let mut count = 0;
            let mut closed = false;
            for _ in 0..MAX_CYCLE {
                m = m.mul(&cross.m);
                let back = cross.m.inv();
                x = act_klein(&back, x);
                count += (dot(sub(x, start), sub(x, start)) < 1e-13) as u32;
                if m.is_identity(1e-5) {
                    closed = true;
                    break;
                }
                cross = active.iter().find(|e| (dot(e.n, x) - e.off).abs() < 1e-7 && !e.m.same(&back, 1e-6))?;
            }
            if !closed || count == 0 {
                return None;
            }
            if count > 1 {
                out.push((a, b, count));
            }
        }
    }
    Some(out)
}

/// The number of cusps. None if that isn't clear.
fn cusps(poly: &Polyhedron, active: &[Element]) -> Option<usize> {
    let ideal = poly.ideal_points(1e-7);
    let precise = active.iter().all(|e| e.err <= MAX_CUSP_ERROR);
    if !precise && poly.ideal_points(1e-3).len() != ideal.len() {
        return None;
    }
    let mut seen: Vec<V3> = vec![];
    let mut count = 0;
    for p in ideal {
        if seen.iter().any(|&q| near(p, q)) {
            continue;
        }
        let cycle = Cycle::new(p, active, 400);
        if !cycle.closed {
            return None;
        }
        seen.extend(cycle.points);
        let mut loops: Vec<M> = cycle.loops.iter().map(|l| l.0).collect();
        loops.truncate(12);
        // Faces can also touch at a point that isn't a limit point.
        let is_cusp = stabiliser(p, &loops).0 > 0;
        if !precise && !is_cusp {
            return None;
        }
        count += is_cusp as usize;
    }
    Some(count)
}

/// A circle on the sphere that the group preserves, as a plane n·x = d.
struct Circle {
    n: V3,
    d: f64,
    /// Whether any element swaps its sides.
    swapped: bool,
}

fn circle(gens: &[M]) -> Option<Circle> {
    // It has to go through these.
    let points: Vec<V3> = combinations(gens).iter().flat_map(|m| m.limit_points()).map(to_sphere).collect();
    let far = |p: V3, q: V3| dot(sub(p, q), sub(p, q));
    let a = *points.first()?;
    let b = *points.iter().max_by(|&&p, &&q| far(a, p).total_cmp(&far(a, q)))?;
    let c = *points.iter().max_by(|&&p, &&q| far(a, p).min(far(b, p)).total_cmp(&far(a, q).min(far(b, q))))?;
    let n = cross(sub(b, a), sub(c, a));
    let len = dot(n, n).sqrt();
    if len < 1e-5 {
        return None;
    }
    let n = scale(n, 1.0 / len);
    let d = dot(n, a);
    let kept = gens.iter().all(|m| [a, b, c].iter().all(|&p| (dot(n, act_klein(m, p)) - d).abs() < 1e-6));
    kept.then(|| Circle { n, d, swapped: gens.iter().any(|m| dot(n, act_klein(m, n)) < d) })
}

impl Circle {
    /// Whether the limit set is all of it, so that D only meets it in points.
    fn is_limit_set(&self, active: &[Element]) -> bool {
        let e1 = cross(self.n, if self.n[0].abs() < 0.6 { [1.0, 0.0, 0.0] } else { [0.0, 1.0, 0.0] });
        let e1 = scale(e1, 1.0 / dot(e1, e1).sqrt());
        let e2 = cross(self.n, e1);
        let radius = (1.0 - self.d * self.d).sqrt();
        // The arcs outside each face.
        let mut arcs: Vec<(f64, f64)> = vec![];
        for e in active {
            let (x, y) = (radius * dot(e.n, e1), radius * dot(e.n, e2));
            let (size, level) = (x.hypot(y), e.off - self.d * dot(e.n, self.n));
            if level <= -size {
                return true;
            }
            if level < size {
                let half = (level / size).acos();
                let from = (y.atan2(x) - half).rem_euclid(2.0 * PI);
                arcs.push((from, from + 2.0 * half));
            }
        }
        arcs.sort_by(|a, b| a.0.total_cmp(&b.0));
        let Some(&(start, _)) = arcs.first() else { return false };
        // Going around twice allows for arcs that go past the start.
        let mut end = start;
        for turn in [0.0, 2.0 * PI] {
            for &(from, to) in &arcs {
                if from + turn > end + 1e-5 {
                    return false;
                }
                end = end.max(to + turn);
            }
        }
        true
    }

    /// The orders of the cone points of the quotient of the plane, if no element swaps
    /// its sides. Then every rotation has its axis at right angles to the plane.
    fn cone_points(&self, cones: &[Cone], active: &[Element]) -> Option<Vec<u32>> {
        let mut found: Vec<(Vec<V3>, u32)> = vec![];
        for &(a, b, n) in cones {
            let mut x = lerp(a, b, (self.d - dot(self.n, a)) / dot(self.n, sub(b, a)));
            if !(dot(x, x) < 1.0) {
                return None;
            }
            // Move it into D.
            for _ in 0..1000 {
                let Some(e) = active.iter().max_by(|e, f| (dot(e.n, x) - e.off).total_cmp(&(dot(f.n, x) - f.off))) else { break };
                if dot(e.n, x) - e.off < 1e-9 {
                    break;
                }
                x = act_klein(&e.m.inv(), x);
            }
            if !found.iter().any(|f| f.0.iter().any(|&p| near(p, x))) {
                let cycle = Cycle::new(x, active, 400);
                if !cycle.closed {
                    return None;
                }
                found.push((cycle.points, n));
            }
        }
        let mut orders: Vec<u32> = found.iter().map(|f| f.1).collect();
        orders.sort();
        Some(orders)
    }
}

/// The volume of D, if it is finite.
///
/// Cut D into cones from the origin to its faces. Take a face at distance d, and a point
/// of it at distance r from the origin, at an angle t from the nearest point of the
/// plane. The part of the cone over the sector going out to there is (r cos t - d) / 2
/// for each radian the sector turns, so only an integral along the edges is left.
fn volume(poly: &Polyhedron) -> f64 {
    let mut total = 0.0;
    for f in poly.faces.iter().filter(|f| f.element.is_some()) {
        let foot = scale(f.n, f.off);
        let d = f.off.atanh();
        let mut face = 0.0;
        for (i, &a) in f.polygon.iter().enumerate() {
            let (a, b) = (sub(a, foot), sub(f.polygon[(i + 1) % f.polygon.len()], foot));
            let ab = sub(b, a);
            // The nearest point of the edge to the foot, and the angles of its ends from
            // there.
            let near = sub(a, scale(ab, dot(a, ab) / dot(ab, ab)));
            let h = dot(near, near).sqrt();
            if h < 1e-12 {
                continue;
            }
            let len = dot(ab, ab).sqrt();
            let (from, to) = ((dot(a, ab) / len).atan2(h), (dot(b, ab) / len).atan2(h));
            // Tanh-sinh quadrature, as there is a singularity at any ideal vertex.
            const N: i32 = 40;
            const STEP: f64 = 3.2 / N as f64;
            let mut sum = 0.0;
            for k in -N..=N {
                let s = k as f64 * STEP;
                let u = PI / 2.0 * s.sinh();
                let weight = STEP * PI / 2.0 * s.cosh() / u.cosh().powi(2);
                let angle = (from + to) / 2.0 + (to - from) / 2.0 * u.tanh();
                let klein = f.off.hypot(h / angle.cos()).min(1.0 - 1e-16);
                sum += weight * (klein.atanh() * f.off / klein - d) / 2.0;
            }
            face += sum * (to - from) / 2.0 * dot(f.n, cross(a, b)).signum();
        }
        total += face.abs();
    }
    total
}

/// Describes the group with this domain. The generators should be the ones it was made
/// from, without inverses. `finite_volume` is whether D only meets the sphere in points.
pub(crate) fn classify(poly: &Polyhedron, active: &[Element], gens: &[Approx], finite_volume: bool) -> Class {
    let faces: Vec<M> = active.iter().map(|e| e.m).collect();
    if let Some(name) = finite(&faces) {
        return Class { name: "Finite", details: vec![("Group", name)] };
    }
    if let Some(name) = elementary(&faces) {
        return Class { name: "Elementary", details: vec![("Group", name)] };
    }

    let cones = cones(poly, active);
    let cusps = cusps(poly, active);
    let torsion = cones.as_ref().map(|cones| {
        let mut orders: Vec<u32> = cones.iter().map(|c| c.2).collect();
        orders.sort();
        orders.dedup();
        orders
    });
    let torsion_free = torsion.as_ref().is_some_and(|t| t.is_empty());
    let mut details: Vec<(&'static str, String)> = vec![];
    let mut name = "Geometrically finite";

    if finite_volume {
        name = "Finite volume";
        details.push(("Limit set", "whole sphere".into()));
        details.push(("Volume", format!("{:.6}", volume(poly))));
    } else {
        let free = torsion_free && gens.len() == 2;
        let commutator = match gens {
            [a, b] => a.mul(b).mul(&a.inv()).mul(&b.inv()),
            _ => Approx::ID,
        };
        let punctured_torus = free && (commutator.m.trace() + c(2.0, 0.0)).norm_sq().sqrt() <= 1e-8 + 2.0 * commutator.err;
        // More cusps than a free group can have, or fewer than were just found, would
        // mean that rounding error has got in the way.
        let cusps = cusps.filter(|&n| !free || (punctured_torus as usize..=3).contains(&n));

        let circle = circle(&faces);
        let whole_circle = circle.as_ref().is_some_and(|c| c.is_limit_set(active));
        if free {
            details.push(("Group", "free of rank 2".into()));
        }
        if let Some(circle) = &circle {
            name = if circle.swapped { "Extended Fuchsian" } else { "Fuchsian" };
            let cone_points = cones.as_ref().filter(|_| !circle.swapped).and_then(|cones| circle.cone_points(cones, active));
            if let (Some(mut points), Some(cusps), true) = (cone_points, cusps, whole_circle) {
                points.extend(vec![0; cusps]);
                // With two generators, a surface with three of these is a sphere.
                if points.len() == 3 && gens.len() == 2 {
                    details.push(("Surface", format!("sphere, triangle group ({})", list(&points))));
                }
            }
        }
        match cusps {
            Some(0) if free => {
                details.push(("Limit set", if circle.is_some() { "Cantor set in a circle" } else { "Cantor set" }.into()));
                if circle.is_some() {
                    details.push(("Also", name.into()));
                }
                name = "Schottky";
            }
            Some(n) if punctured_torus => {
                details.push(("Surface", "punctured torus".into()));
                if circle.is_none() && n == 1 {
                    name = "Quasifuchsian";
                    details.push(("Limit set", "Jordan curve".into()));
                } else if n > 1 {
                    details.push(("Accidental parabolics", (n - 1).to_string()));
                }
            }
            _ => {}
        }
        if circle.is_some() && name != "Schottky" {
            details.push(("Limit set", if whole_circle { "circle" } else { "Cantor set in a circle" }.into()));
        }
        details.push(("Volume", "infinite".into()));
        if let Some(n) = cusps {
            details.push(("Cusps", if n == 0 { "none".into() } else { n.to_string() }));
        }
    }
    if finite_volume {
        if let Some(n) = cusps {
            details.push(("Cusps", if n == 0 { "none (compact)".into() } else { n.to_string() }));
        }
    }
    if let Some(orders) = torsion {
        details.push(("Torsion", if orders.is_empty() { "none".into() } else { format!("order {}", list(&orders)) }));
    }
    Class { name, details }
}
