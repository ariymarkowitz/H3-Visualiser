//! Which surface each part of the sky belongs to.

use crate::domain::Domain;
use crate::faces::*;
use crate::hyperboloid::*;
use crate::math::*;
use std::collections::HashMap;

/// Along each side of the map of the sphere at infinity. Matches SKY_SIZE in inside.wgsl.
const SIZE: usize = 96;

/// The direction at a place on a map, from -1 to 1 each way. The map is an octahedron with half of it folded
/// out.
pub fn octahedron(x: f64, y: f64) -> V3 {
    let z = 1.0 - x.abs() - y.abs();
    let sign = |x: f64| if x < 0.0 { -1.0 } else { 1.0 };
    unit_vector(if z >= 0.0 { [x, y, z] } else { [(1.0 - y.abs()) * sign(x), (1.0 - x.abs()) * sign(y), z] })
}

/// Points at infinity that depend only on the isometries, and move with them, to tell the surfaces apart by.
/// Each has the number to give the surface it is in.
///
/// ab - ba is a half turn taking a and b to their inverses. If the group is that of a punctured torus with a
/// surface on each side of the limit set, it fixes one point in each. The same goes for its products with a
/// and b, but where there is a cusp, some of these are in the limit set. If a and b don't cross, as for a
/// sphere with three holes, a point of each side is fixed by the sum or difference of them, leaving out their
/// traces.
fn landmarks(gens: &[M]) -> Vec<(V3, usize)> {
    let [a, b] = gens else { return vec![] };
    let add = |m: &M, n: &M, sign: f64| M(std::array::from_fn(|i| m.0[i] + n.0[i].scale(sign)));
    let traceless = |m: &M| {
        let half = m.trace().scale(0.5);
        M([m.0[0] - half, m.0[1], m.0[2], m.0[3] - half])
    };
    let turn = add(&a.mul(b), &b.mul(a), -1.0);
    let (a0, b0) = (traceless(a), traceless(b));
    let mut out = vec![];
    for m in [turn, turn.mul(a), turn.mul(b), add(&a0, &b0, -1.0), add(&a0, &b0, 1.0)] {
        let root = m.det().sqrt();
        if root.norm_sq() < 1e-12 {
            continue;
        }
        // The fixed points are the eigenvectors for i√det and -i√det, in that order.
        for (number, sign) in [1.0, -1.0].into_iter().enumerate() {
            let s = c(-sign * root.im, sign * root.re);
            let (v, w) = ([m.0[1], s - m.0[0]], [s - m.0[3], m.0[2]]);
            out.push((to_sphere(unit(if norm_sq(w) > norm_sq(v) { w } else { v })), number));
        }
    }
    out
}

/// Moves a point at infinity into the domain, if it isn't in the limit set.
fn enter(faces: &[Face], mut v: V3) -> V3 {
    for _ in 0..200 {
        v = unit_vector(v);
        let Some(face) = furthest(faces, point(v, 1.0)) else { break };
        v = space(apply(&face.pairing, point(v, 1.0)));
    }
    v
}

/// The number of the surface at each place on the map. The landmarks say which surface has which number, so
/// that depends only on the isometries, and not on what they were before.
pub fn sky(domain: &Domain, gens: &[M], base: &M) -> Vec<u32> {
    let faces = &domain.faces;
    let at = |i: usize| (2 * i + 1) as f64 / SIZE as f64 - 1.0;
    let mut labels: Vec<Option<usize>> = (0..SIZE * SIZE).map(|i| domain.surfaces.at(octahedron(at(i % SIZE), at(i / SIZE)))).collect();
    let mut counts: HashMap<usize, usize> = HashMap::new();
    let mut order: Vec<usize> = vec![];
    for &label in labels.iter().flatten() {
        let count = counts.entry(label).or_default();
        if *count == 0 {
            order.push(label);
        }
        *count += 1;
    }
    order.sort_by_key(|label| std::cmp::Reverse(counts[label]));

    let mut numbers: HashMap<usize, usize> = HashMap::new();
    let give = |label: usize, mut number: usize, numbers: &mut HashMap<usize, usize>| {
        let taken = |n: usize| numbers.values().any(|&x| x == n);
        while taken(number) {
            number = if number == 1 && !taken(0) { 0 } else { number + 1 };
        }
        numbers.insert(label, number);
    };
    // One on its own is always the first.
    let landmarks = if order.len() > 1 { landmarks(gens) } else { vec![] };
    let to_domain = lorentz(&base.inv());
    for (p, number) in landmarks {
        if numbers.len() == order.len() {
            break;
        }
        let v = enter(faces, space(apply(&to_domain, point(p, 1.0))));
        // It could be in the limit set, or on the edge of the domain. So look all around it, and leave it out
        // if that isn't all in the same surface.
        let mut found: Vec<usize> = vec![];
        for d in [[1., 0., 0.], [0., 1., 0.], [0., 0., 1.], [1., 1., 1.], [1., -1., 1.], [-1., 1., 1.], [1., 1., -1.]] {
            for e in [0.015, -0.015] {
                found.extend(domain.surfaces.at(enter(faces, lerp(v, [v[0] + d[0], v[1] + d[1], v[2] + d[2]], e))));
            }
        }
        found.sort_unstable();
        found.dedup();
        if let [label] = found[..] {
            if counts.contains_key(&label) && !numbers.contains_key(&label) {
                give(label, number, &mut numbers);
            }
        }
    }
    for label in order {
        if !numbers.contains_key(&label) {
            give(label, 0, &mut numbers);
        }
    }
    // Spread a little past the edges, where a texel is only partly in the domain.
    for _ in 0..2 {
        let old = labels.clone();
        let near = |i: usize, step: isize| i.checked_add_signed(step).and_then(|j| old.get(j).copied().flatten());
        let n = SIZE as isize;
        for (i, label) in labels.iter_mut().enumerate() {
            *label = label.or_else(|| [-1, 1, -n, n].into_iter().find_map(|step| near(i, step)));
        }
    }
    labels.iter().map(|label| label.map_or(0, |l| numbers[&l] as u32)).collect()
}
