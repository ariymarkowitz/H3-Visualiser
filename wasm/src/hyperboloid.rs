//! Points of hyperbolic space as (x, y, z, t) with t² - x² - y² - z² = 1, and the real matrices
//! acting on them. Planes are given by their unit normals, and points at infinity by null vectors.
//! src/lib/math/h3-math.ts uses the same convention.

use crate::math::*;

pub type Point = [f64; 4];
/// The columns of a matrix.
pub type Lorentz = [Point; 4];

pub const ORIGIN: Point = [0.0, 0.0, 0.0, 1.0];

#[inline(always)]
pub fn product(a: Point, b: Point) -> f64 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2] - a[3] * b[3]
}
/// a + s b.
#[inline(always)]
pub fn plus(a: Point, b: Point, s: f64) -> Point {
    [0, 1, 2, 3].map(|i| a[i] + s * b[i])
}
#[inline(always)]
pub fn times(a: Point, s: f64) -> Point {
    a.map(|x| x * s)
}
/// The dot product with this is the product with the point.
pub fn negated(p: Point) -> Point {
    [p[0], p[1], p[2], -p[3]]
}
pub fn space(p: Point) -> V3 {
    [p[0], p[1], p[2]]
}
pub fn point(v: V3, t: f64) -> Point {
    [v[0], v[1], v[2], t]
}
/// The square of how far apart they are, as plain vectors.
pub fn difference_sq(a: Point, b: Point) -> f64 {
    plus(a, b, -1.0).iter().map(|x| x * x).sum()
}
/// Scales a vector inside the light cone to a point.
pub fn on_hyperboloid(p: Point) -> Point {
    times(p, 1.0 / (-product(p, p)).sqrt())
}
/// Scales a vector outside the light cone to the normal of a plane.
pub fn unit_normal(p: Point) -> Point {
    times(p, 1.0 / product(p, p).sqrt())
}

/// The action of a determinant 1 matrix.
pub fn lorentz(m: &M) -> Lorentz {
    let [a, b, c, d] = m.0;
    // m h m* for h with a single 1 at each position, as the entries needed below.
    let image = |l: [C; 2], r: [C; 2]| [l[0] * r[0].conj(), l[0] * r[1].conj(), l[1] * r[1].conj()];
    let point = |[p, q, s]: [C; 3]| [q.re, -q.im, (p.re - s.re) / 2.0, (p.re + s.re) / 2.0];
    let (left, right) = ([a, c], [b, d]);
    let [e00, e01, e10, e11] = [image(left, left), image(left, right), image(right, left), image(right, right)];
    let sum = |u: [C; 3], v: [C; 3]| [0, 1, 2].map(|i| u[i] + v[i]);
    let difference = |u: [C; 3], v: [C; 3]| [0, 1, 2].map(|i| u[i] - v[i]);
    [
        point(sum(e01, e10)),
        point(difference(e10, e01).map(|z| C { re: -z.im, im: z.re })),
        point(difference(e00, e11)),
        point(sum(e00, e11)),
    ]
}

#[inline(always)]
pub fn apply(m: &Lorentz, p: Point) -> Point {
    [0, 1, 2, 3].map(|i| m[0][i] * p[0] + m[1][i] * p[1] + m[2][i] * p[2] + m[3][i] * p[3])
}

pub fn compose(m: &Lorentz, n: &Lorentz) -> Lorentz {
    n.map(|column| apply(m, column))
}

/// It has the same entries as the transpose, but for some signs.
pub fn inverse(m: &Lorentz) -> Lorentz {
    [0, 1, 2, 3].map(|j| [0, 1, 2, 3].map(|i| if (i == 3) != (j == 3) { -m[i][j] } else { m[i][j] }))
}

/// The isometry moving the origin to a point, without turning. It is the square root of the matrix for
/// that point.
pub fn boost([x, y, z, t]: Point) -> M {
    let s = 1.0 / (2.0 * (1.0 + t)).sqrt();
    M([c(s * (1.0 + t + z), 0.0), c(s * x, -s * y), c(s * x, s * y), c(s * (1.0 + t - z), 0.0)])
}

/// The complex matrix with this action, up to sign.
pub fn from_lorentz(m: &Lorentz) -> M {
    let shift = boost(m[3]);
    // What is left is a rotation, which is found as a quaternion, from its largest entry.
    let [u, v, w, _] = compose(&inverse(&lorentz(&shift)), m);
    let squares = [
        1.0 + u[0] + v[1] + w[2],
        1.0 + u[0] - v[1] - w[2],
        1.0 - u[0] + v[1] - w[2],
        1.0 - u[0] - v[1] + w[2],
    ];
    let (zy, xz, yx) = (v[2] - w[1], w[0] - u[2], u[1] - v[0]);
    let (xy, yz, zx) = (u[1] + v[0], v[2] + w[1], w[0] + u[2]);
    let rows = [[squares[0], zy, xz, yx], [zy, squares[1], xy, zx], [xz, xy, squares[2], yz], [yx, zx, yz, squares[3]]];
    let row = rows[(0..4).max_by(|&i, &j| squares[i].total_cmp(&squares[j])).unwrap()];
    let [w, x, y, z] = times(row, 1.0 / row.iter().map(|x| x * x).sum::<f64>().sqrt());
    shift.mul(&M([c(w, -z), c(-y, -x), c(y, -x), c(w, z)]))
}

/// A point at infinity as a pair of complex numbers. This is the other way around from atInfinity in
/// inside.wgsl.
pub fn to_pair([x, y, z, t]: Point) -> [f64; 4] {
    let r = (t + z.abs()).sqrt();
    if z >= 0.0 { [r, 0.0, x / r, y / r] } else { [x / r, -y / r, r, 0.0] }
}

pub fn flat(m: &M) -> [f64; 8] {
    std::array::from_fn(|i| if i % 2 == 0 { m.0[i / 2].re } else { m.0[i / 2].im })
}

/// Part of the line through p with unit tangent d.
#[derive(Clone, Copy, Debug)]
pub struct Rod {
    pub p: Point,
    pub d: Point,
    /// Where it starts and ends, as tanh of the distance from p.
    pub low: f64,
    pub high: f64,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn matrices_and_their_actions() {
        let m = M([c(1.3, -0.4), c(0.2, 2.1), c(-0.7, 0.5), c(0.9, 1.1)]).normalized().unwrap();
        let n = M([c(-0.3, 0.8), c(1.2, 0.1), c(0.4, -1.5), c(0.6, 0.2)]).normalized().unwrap();
        let close = |a: &Lorentz, b: &Lorentz| a.iter().flatten().zip(b.iter().flatten()).all(|(x, y)| (x - y).abs() < 1e-10);
        assert!(close(&compose(&lorentz(&m), &lorentz(&n)), &lorentz(&m.mul(&n))));
        assert!(close(&inverse(&lorentz(&m)), &lorentz(&m.inv())));
        assert!(from_lorentz(&lorentz(&m)).same(&m, 1e-10));
        let (t, v) = m.orbit_point();
        assert!(plus(lorentz(&m)[3], point(v, t), -1.0).iter().all(|x| x.abs() < 1e-10));
    }
}
