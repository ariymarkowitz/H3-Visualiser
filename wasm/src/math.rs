//! Complex 2x2 matrices and their action on hyperbolic space.
//!
//! Points of H3 are written on the hyperboloid, as (t, v) with t² - |v|² = 1.
//! The Poincaré ball point is v / (t + 1) and the Klein ball point is v / t.
//! Points of the boundary sphere are written as spinors: the unit vector
//! (z, w) in ℂ² stands for the boundary point z / w.

use std::{f64::consts::PI, ops::{Add, Mul, Neg, Sub}};

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct C {
    pub re: f64,
    pub im: f64,
}

pub const fn c(re: f64, im: f64) -> C {
    C { re, im }
}

pub const ZERO: C = c(0.0, 0.0);
pub const ONE: C = c(1.0, 0.0);

impl C {
    pub fn conj(self) -> C {
        c(self.re, -self.im)
    }
    pub fn norm_sq(self) -> f64 {
        self.re * self.re + self.im * self.im
    }
    pub fn size(self) -> f64 {
        self.norm_sq().sqrt()
    }
    pub fn scale(self, k: f64) -> C {
        c(self.re * k, self.im * k)
    }
    pub fn div(self, o: C) -> C {
        (self * o.conj()).scale(1.0 / o.norm_sq())
    }
    pub fn sqrt(self) -> C {
        // The second branch avoids cancellation near the negative real axis.
        let r = self.re.hypot(self.im);
        if r == 0.0 {
            ZERO
        } else if self.re >= 0.0 {
            let x = ((r + self.re) / 2.0).sqrt();
            c(x, self.im / (2.0 * x))
        } else {
            let y = ((r - self.re) / 2.0).sqrt().copysign(self.im);
            c(self.im / (2.0 * y), y)
        }
    }
}

impl Add for C {
    type Output = C;
    #[inline(always)]
    fn add(self, o: C) -> C {
        c(self.re + o.re, self.im + o.im)
    }
}
impl Sub for C {
    type Output = C;
    #[inline(always)]
    fn sub(self, o: C) -> C {
        c(self.re - o.re, self.im - o.im)
    }
}
impl Mul for C {
    type Output = C;
    #[inline(always)]
    fn mul(self, o: C) -> C {
        c(self.re * o.re - self.im * o.im, self.re * o.im + self.im * o.re)
    }
}
impl Neg for C {
    type Output = C;
    fn neg(self) -> C {
        c(-self.re, -self.im)
    }
}

pub fn size(v: &[C]) -> f64 {
    v.iter().map(|z| z.norm_sq()).sum::<f64>().sqrt()
}

pub type V3 = [f64; 3];

#[inline(always)]
pub fn dot(a: V3, b: V3) -> f64 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
pub fn sub(a: V3, b: V3) -> V3 {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
pub fn scale(a: V3, k: f64) -> V3 {
    [a[0] * k, a[1] * k, a[2] * k]
}
pub fn lerp(a: V3, b: V3, t: f64) -> V3 {
    [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}
pub fn cross(a: V3, b: V3) -> V3 {
    [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}
pub fn length(v: V3) -> f64 {
    dot(v, v).sqrt()
}
pub fn unit_vector(v: V3) -> V3 {
    scale(v, 1.0 / length(v))
}
/// The square of the distance between two points.
pub fn distance_sq(a: V3, b: V3) -> f64 {
    let d = sub(a, b);
    dot(d, d)
}
pub fn mean(points: &[V3]) -> V3 {
    let sum = points.iter().fold([0.0; 3], |s, p| [0, 1, 2].map(|i| s[i] + p[i]));
    scale(sum, 1.0 / points.len() as f64)
}
/// The ends of each side of a polygon.
#[inline(always)]
pub fn sides(polygon: &[V3]) -> impl Iterator<Item = (V3, V3)> + '_ {
    (0..polygon.len()).map(|i| (polygon[i], polygon[if i + 1 < polygon.len() { i + 1 } else { 0 }]))
}
/// Two unit vectors at right angles to this one, and to each other.
pub fn across(n: V3) -> [V3; 2] {
    let e = unit_vector(cross(n, if n[0].abs() < 0.6 { [1.0, 0.0, 0.0] } else { [0.0, 1.0, 0.0] }));
    [e, cross(n, e)]
}
/// Points spread evenly on the unit sphere, along a spiral.
pub fn spiral(count: usize) -> impl Iterator<Item = V3> {
    (0..count).map(move |i| {
        let z = 1.0 - (2 * i + 1) as f64 / count as f64;
        let (y, x) = (i as f64 * PI * (3.0 - 5f64.sqrt())).sin_cos();
        let r = (1.0 - z * z).sqrt();
        [r * x, r * y, z]
    })
}
pub fn pack_v3(v: V3, w: f64) -> [f32; 4] {
    [v[0], v[1], v[2], w].map(|x| x as f32)
}

/// Row-major [a, b, c, d].
#[derive(Clone, Copy, Debug)]
pub struct M(pub [C; 4]);

impl M {
    pub const ID: M = M([ONE, ZERO, ZERO, ONE]);

    pub fn from_slice(s: &[f64]) -> M {
        M([c(s[0], s[1]), c(s[2], s[3]), c(s[4], s[5]), c(s[6], s[7])])
    }

    pub fn det(&self) -> C {
        self.0[0] * self.0[3] - self.0[1] * self.0[2]
    }

    /// Scales to determinant 1. None if singular.
    pub fn normalized(&self) -> Option<M> {
        let d = self.det();
        if !(d.norm_sq() >= 1e-20) || !d.norm_sq().is_finite() {
            return None;
        }
        // If it is only off by rounding, dividing by it would add error.
        if (d - ONE).size() <= 8.0 * f64::EPSILON * self.size().powi(2) {
            return Some(*self);
        }
        let s = d.sqrt();
        Some(M(self.0.map(|z| z.div(s))))
    }

    /// The Frobenius norm.
    pub fn size(&self) -> f64 {
        size(&self.0)
    }

    #[inline(always)]
    pub fn mul(&self, o: &M) -> M {
        let (a, b) = (&self.0, &o.0);
        M([
            a[0] * b[0] + a[1] * b[2],
            a[0] * b[1] + a[1] * b[3],
            a[2] * b[0] + a[3] * b[2],
            a[2] * b[1] + a[3] * b[3],
        ])
    }

    /// Inverse of a determinant 1 matrix.
    pub fn inv(&self) -> M {
        let [a, b, c, d] = self.0;
        M([d, -b, -c, a])
    }

    pub fn trace(&self) -> C {
        self.0[0] + self.0[3]
    }

    /// tr² - 4, which is 0 for parabolics and the identity.
    pub fn disc(&self) -> C {
        let t = self.trace();
        t * t - c(4.0, 0.0)
    }

    /// Image of the origin of the ball, on the hyperboloid.
    #[inline(always)]
    pub fn orbit_point(&self) -> (f64, V3) {
        let [a, b, c, d] = self.0;
        let top = a.norm_sq() + b.norm_sq();
        let bottom = c.norm_sq() + d.norm_sq();
        let z = a * c.conj() + b * d.conj();
        ((top + bottom) / 2.0, [z.re, -z.im, (top - bottom) / 2.0])
    }

    /// Whether two determinant 1 matrices agree in PSL(2, ℂ).
    #[inline(always)]
    pub fn same(&self, o: &M, eps: f64) -> bool {
        let (mut plus, mut minus) = (0.0f64, 0.0f64);
        for i in 0..4 {
            let (p, m) = (self.0[i] - o.0[i], self.0[i] + o.0[i]);
            plus = plus.max(p.re.abs()).max(p.im.abs());
            minus = minus.max(m.re.abs()).max(m.im.abs());
        }
        plus <= eps || minus <= eps
    }

    /// The Frobenius norm of the difference, whichever sign makes it smaller.
    pub fn distance(&self, o: &M) -> f64 {
        let sum = |f: fn(C, C) -> C| (0..4).map(|i| f(self.0[i], o.0[i]).norm_sq()).sum::<f64>();
        sum(|a, b| a - b).min(sum(|a, b| a + b)).sqrt()
    }

    pub fn is_identity(&self, eps: f64) -> bool {
        self.same(&M::ID, eps)
    }

    pub fn apply(&self, s: Spinor) -> Spinor {
        [self.0[0] * s[0] + self.0[1] * s[1], self.0[2] * s[0] + self.0[3] * s[1]]
    }

    /// Fixed points on the boundary, which are the same if this is parabolic.
    pub fn fixed_points(&self) -> [Spinor; 2] {
        let [a, b, c, d] = self.0;
        let root = self.disc().sqrt();
        [root, -root].map(|root| {
            let mu = (self.trace() + root).scale(0.5);
            let (p, q) = ([b, mu - a], [mu - d, c]);
            if norm_sq(p) > norm_sq(q) { unit(p) } else { unit(q) }
        })
    }

    /// The limit points among them: two if loxodromic, one if parabolic. An
    /// elliptic element also has two, but they need not be limit points, so
    /// none are returned.
    pub fn limit_points(&self) -> Vec<Spinor> {
        let tr = self.trace();
        let disc = self.disc();
        let parabolic = disc.norm_sq() < 1e-18;
        if parabolic && self.is_identity(1e-7) {
            return vec![];
        }
        if !parabolic && tr.im.abs() < 1e-9 && tr.re.abs() < 2.0 {
            return vec![];
        }
        let points = self.fixed_points();
        points[..if parabolic { 1 } else { 2 }].to_vec()
    }
}

/// A determinant 1 matrix, with a bound on the size of the error in it.
#[derive(Clone, Copy, Debug)]
pub struct Approx {
    pub m: M,
    pub err: f64,
}

impl Approx {
    pub const ID: Approx = Approx { m: M::ID, err: 0.0 };

    /// A matrix that is only wrong by rounding.
    pub fn rounded(m: M) -> Approx {
        Approx { m, err: 4.0 * f64::EPSILON * m.size() }
    }

    pub fn mul(&self, o: &Approx) -> Approx {
        let (a, b) = (self.m.size(), o.m.size());
        Approx { m: self.m.mul(&o.m), err: a * o.err + b * self.err + self.err * o.err + 4.0 * f64::EPSILON * a * b }
    }

    pub fn inv(&self) -> Approx {
        Approx { m: self.m.inv(), err: self.err }
    }

    /// self · o · self⁻¹ · o⁻¹.
    pub fn commutator(&self, o: &Approx) -> Approx {
        self.mul(o).mul(&self.inv()).mul(&o.inv())
    }

    /// How far this moves the origin, as cosh.
    pub fn cosh(&self) -> f64 {
        self.m.orbit_point().0
    }
}

pub type Spinor = [C; 2];

pub fn norm_sq(s: Spinor) -> f64 {
    s[0].norm_sq() + s[1].norm_sq()
}

pub fn unit(s: Spinor) -> Spinor {
    let k = 1.0 / norm_sq(s).sqrt();
    [s[0].scale(k), s[1].scale(k)]
}

/// How far apart the points of two unit spinors are, as the square of half the distance on the sphere.
pub fn gap(s: Spinor, t: Spinor) -> f64 {
    (s[0] * t[1] - s[1] * t[0]).norm_sq()
}

/// The point of the unit sphere for a unit spinor.
pub fn to_sphere(s: Spinor) -> V3 {
    let z = s[0] * s[1].conj();
    [2.0 * z.re, -2.0 * z.im, s[0].norm_sq() - s[1].norm_sq()]
}

pub fn from_sphere(n: V3) -> Spinor {
    if n[2] < 0.0 {
        let w = ((1.0 - n[2]) / 2.0).sqrt();
        [c(n[0] / (2.0 * w), -n[1] / (2.0 * w)), c(w, 0.0)]
    } else {
        let z = ((1.0 + n[2]) / 2.0).sqrt();
        [c(z, 0.0), c(n[0] / (2.0 * z), n[1] / (2.0 * z))]
    }
}
