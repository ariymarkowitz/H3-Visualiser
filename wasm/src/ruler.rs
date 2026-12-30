//! How long the same length is at each place in the sky, so that things drawn there can look the same size
//! everywhere, for any group. It is measured against the limit set: if a point of the sky is taken to
//! infinity, it is one over how large the limit set is then. This is Ferrand's metric. It doesn't depend on
//! the domain or its middle, as the isometries of the group keep it the same, and inside a round disk it is
//! the usual hyperbolic metric.

use crate::faces::*;
use crate::hyperboloid::*;
use crate::math::*;
use crate::sky::octahedron;
use std::collections::HashSet;

/// Along each side of the map of it. Matches RULER_SIZE in inside.wgsl.
const SIZE: usize = 65;
/// How close together the points of the limit set to measure from can be, near the domain and further than
/// this from it, and about how many to find. The ones near it matter the most.
const SPACING: f64 = 0.012;
const NEAR: f64 = 0.15;
const FAR_SPACING: f64 = 0.12;
const MOST_POINTS: usize = 1000;
/// The most products of two faces to look for limit points in, if the faces are only rotations.
const MOST_PRODUCTS: usize = 400;
/// Places this far outside the domain are left out, as an angle. It is a bit more than the map's spacing.
const MARGIN: f64 = 0.12;
/// Limit points closer than this are the same one, from rounding.
const SAME: f64 = 0.01;

fn apart(a: V3, b: V3) -> f64 {
    length(sub(a, b))
}

fn act(m: &Lorentz, v: V3) -> V3 {
    let p = apply(m, point(v, 1.0));
    scale(space(p), 1.0 / p[3])
}

/// Where an isometry that isn't a rotation takes everything in the end.
fn attractor(m: &M) -> V3 {
    // How much it stretches a fixed point is the size of its eigenvalue.
    let [p, q] = m.fixed_points();
    to_sphere(if norm_sq(m.apply(q)) > norm_sq(m.apply(p)) { q } else { p })
}

/// Points spread around the limit set.
fn limit_points(faces: &[Face], outside: impl Fn(V3, f64) -> bool) -> Vec<V3> {
    let mut points: Vec<V3> = faces.iter().filter(|f| !turns(&f.element)).map(|f| attractor(&f.element)).collect();
    let several = |points: &[V3]| points.iter().any(|&p| apart(p, points[0]) > SAME);
    for i in 0..(faces.len() * faces.len()).min(MOST_PRODUCTS) {
        if several(&points) {
            break;
        }
        let (f, g) = (&faces[i % faces.len()], &faces[i / faces.len()]);
        let both = f.element.mul(&g.element);
        if !turns(&both) && !both.is_identity(1e-4) {
            points.push(attractor(&both));
        }
    }
    if !several(&points) {
        points.truncate(1);
        return points;
    }
    let mut found = HashSet::new();
    let mut out: Vec<V3> = vec![];
    let mut add = |p: V3, out: &mut Vec<V3>| {
        let far = outside(p, NEAR);
        let spacing = if far { FAR_SPACING } else { SPACING };
        if found.insert((far, p.map(|x| (x / spacing).round() as i32))) {
            out.push(p);
        }
    };
    for p in points {
        add(p, &mut out);
    }
    let mut i = 0;
    while i < out.len() && out.len() < MOST_POINTS {
        for face in faces {
            add(act(&face.pairing, out[i]), &mut out);
        }
        i += 1;
    }
    out
}

/// The length at each place on the map, as an angle from the middle of the domain. The places are in rows
/// on an octahedron, and the last ones are on its folds.
pub fn ruler(faces: &[Face]) -> Vec<f32> {
    // The circles where the faces meet the sphere.
    let circles: Vec<Point> = faces.iter().map(|f| times(f.normal, 1.0 / length(space(f.normal)))).collect();
    // Whether a direction is further than an angle from the domain, or almost.
    let outside = |v: V3, angle: f64| circles.iter().any(|c| dot(space(*c), v) - c[3] > angle);
    let limit = limit_points(faces, outside);
    // With one limit point, taking it to infinity leaves a flat plane, so it is how far that is moved.
    let flat = limit.first().filter(|_| limit.len() == 1).map(|&p| {
        let far = scale(p, -1.0);
        let moved = |f: &Face| apart(act(&f.pairing, far), far) * apply(&f.pairing, point(far, 1.0))[3].sqrt() / 4.0;
        let least = faces.iter().filter(|f| !turns(&f.element)).map(moved).fold(f64::INFINITY, f64::min);
        if least.is_finite() { least } else { 1.0 }
    });
    // The furthest of these from a point, and the square of how far.
    let furthest = |seen: &[V3], from: V3| {
        seen.iter().fold((from, 0.0), |best, &p| {
            let d = sub(p, from);
            let square = dot(d, d);
            if square > best.1 { (p, square) } else { best }
        })
    };
    let mut seen = limit.clone();
    (0..SIZE * SIZE)
        .map(|i| {
            let [x, y] = [i % SIZE, i / SIZE].map(|k| (2 * k) as f64 / (SIZE - 1) as f64 - 1.0);
            let place = octahedron(x, y);
            if limit.is_empty() {
                return 1.0;
            }
            if let Some(flat) = flat {
                return (flat * apart(place, limit[0]).powi(2)) as f32;
            }
            if outside(place, MARGIN) {
                return 0.0;
            }
            // The limit set, with this place at infinity.
            for (seen, &p) in seen.iter_mut().zip(&limit) {
                let d = sub(p, place);
                *seen = scale(d, 1.0 / dot(d, d).max(1e-12));
            }
            // Going to the furthest one a few times finds two that are about as far apart as any.
            let mut from = furthest(&seen, [0.0; 3]).0;
            let mut width = 0.0f64;
            for _ in 0..3 {
                let (to, square) = furthest(&seen, from);
                from = to;
                width = width.max(square);
            }
            (1.0 / width.sqrt()) as f32
        })
        .collect()
}
