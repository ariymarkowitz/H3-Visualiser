//! Near some cusps, the domain only has two walls, which touch at infinity. A ray going into one of those
//! crosses the same few walls many times. Going through each of them once is a parabolic element, so
//! its kth power is I + k N, and the ray can go past all of those walls in one step.

use crate::faces::*;
use crate::hyperboloid::*;
use crate::math::*;

pub struct Cusp {
    /// For a ray about to leave by a face, what takes it to where it next leaves by that face is I + N.
    pub turn: M,
    /// The product of this null vector with a point is less than 1 close to the cusp, where there is
    /// nothing else in the domain.
    pub point: Point,
    /// Dividing the product of the face's plane with a point by the one above gives how far it is past the
    /// face, which is the same all along each of the other walls. This is how far it is to the same face
    /// again.
    pub width: f64,
    /// The average color of the walls.
    pub color: [f64; 3],
    pub copies: Vec<Crossing>,
    /// The domain can be unfinished on both sides of the strip between the walls, or one, or neither.
    pub sides: usize,
    /// If it is one, dividing the product of this plane with a point by the one with `point` gives how far
    /// along the walls it is, and the unfinished side is further than `from`.
    pub plane: Point,
    pub from: f64,
}

/// A copy of the domain that the ray goes through.
pub struct Crossing {
    pub middle: Point,
    /// How far past the face the middle is, and the furthest it is from there to either wall.
    pub past: f64,
    pub reach: f64,
}

/// How many walls there can be before they repeat.
const MOST_WALLS: usize = 6;
/// How far from the cusp to look, on the sphere, to see if each side is unfinished.
const BESIDE: f64 = 0.01;
/// How much closer to the cusp to start than anything else gets.
const MARGIN: f64 = 1.1;

/// The point at infinity that a parabolic element I + N fixes.
fn fixed_point(n: &M) -> Point {
    let (p, q) = ([n.0[0], n.0[2]], [n.0[1], n.0[3]]);
    let [s, t] = if norm_sq(q) > norm_sq(p) { q } else { p };
    let (a, b) = (s.norm_sq(), t.norm_sq());
    scaled([s.re * t.re + s.im * t.im, s.re * t.im - s.im * t.re, 0.5 * (a - b), 0.5 * (a + b)])
}

fn scaled(p: Point) -> Point {
    times(p, 1.0 / p[3])
}

fn same_point(a: Point, b: Point) -> bool {
    (0..4).all(|i| (a[i] - b[i]).abs() < 1e-3)
}

/// Another face that touches one at infinity.
#[derive(Clone, Copy)]
struct Touch {
    other: usize,
    point: Point,
}

/// The cusps like that, for each face that leads into any. `planes` are those of the faces and then any
/// other walls, and `rods` are everything else in the domain.
pub fn cusps(faces: &[Face], planes: &[Point], rods: &[Rod], is_unfinished: impl Fn(V3) -> bool) -> Vec<Vec<Cusp>> {
    let mut touching: Vec<Vec<Touch>> = vec![vec![]; faces.len()];
    for i in 0..faces.len() {
        for j in i + 1..faces.len() {
            let (f, g) = (&faces[i], &faces[j]);
            if f.pair.is_none() || g.pair.is_none() || !touches(product(f.normal, g.normal)) {
                continue;
            }
            let sum = plus(f.normal, g.normal, 1.0);
            if !(sum[3] > 1e-6) {
                continue;
            }
            let point = scaled(sum);
            if planes.iter().enumerate().any(|(k, p)| k != i && k != j && product(*p, point) > -1e-6) {
                continue;
            }
            touching[i].push(Touch { other: j, point });
            touching[j].push(Touch { other: i, point });
        }
    }
    (0..faces.len())
        .map(|i| touching[i].iter().filter_map(|&touch| follow(i, touch, &touching, faces, planes, rods, &is_unfinished)).collect())
        .collect()
}

fn follow(
    face: usize,
    touch: Touch,
    touching: &[Vec<Touch>],
    faces: &[Face],
    planes: &[Point],
    rods: &[Rod],
    is_unfinished: impl Fn(V3) -> bool,
) -> Option<Cusp> {
    // Go through the walls until it comes to the same one, at the same point.
    let mut walls: Vec<usize> = vec![];
    let mut moves: Vec<M> = vec![];
    let mut total = M::ID;
    let (mut f, mut at) = (face, touch.point);
    loop {
        if walls.len() == MOST_WALLS {
            return None;
        }
        walls.push(f);
        total = faces[f].element.mul(&total);
        moves.push(total);
        let image = scaled(apply(&faces[f].pairing, at));
        let next = touching[faces[f].pair?].iter().find(|t| same_point(t.point, image))?;
        (f, at) = (next.other, next.point);
        if f == face && same_point(at, touch.point) {
            break;
        }
    }
    let total = if total.trace().re < 0.0 { M(total.0.map(|z| -z)) } else { total };
    let [a, b, c, d] = total.0;
    let one = M::ID.0[0];
    let turn = M([a - one, b, c, d - one]);
    if turn.trace().norm_sq().sqrt() > 1e-5 {
        return None;
    }
    let point = fixed_point(&turn);
    if !same_point(point, touch.point) {
        return None;
    }

    let normal = faces[face].normal;
    // How far a plane that meets the others at the cusp is past the face.
    let dot4 = |a: Point, b: Point| (0..4).map(|i| a[i] * b[i]).sum::<f64>();
    let past = |n: Point| dot4(plus(n, normal, -1.0), point) / dot4(point, point);
    let height = |p: Point| -product(p, point);
    // A plane at right angles to the walls, through the cusp.
    let plane = crate::hyperboloid::point(unit_vector(cross(space(point), space(normal))), 0.0);
    let sides = [1.0, -1.0].map(|side| {
        moves.iter().any(|m| {
            let m = lorentz(m);
            let (v, w) = (scaled(apply(&m, point)), apply(&m, plane));
            is_unfinished(unit_vector([0, 1, 2].map(|i| v[i] + side * BESIDE * (w[i] - w[3] * v[i]))))
        })
    });
    let plane = if sides[0] { plane } else { times(plane, -1.0) };
    let mut copies = vec![];
    let (mut from, mut closest) = (0.0f64, f64::INFINITY);
    for (i, m) in moves.iter().enumerate() {
        let back = inverse(&lorentz(m));
        let last = walls[(i + 1) % walls.len()];
        let to = past(apply(&back, faces[last].normal));
        let middle = back[3];
        let at = product(middle, normal) / height(middle);
        copies.push(Crossing { middle, past: at, reach: (at - from).max(to - at) });
        closest = closest.min(height(middle));
        // The highest point of each other plane that is over the strip between the two walls.
        let first = faces[walls[i]].pair?;
        for (k, p) in planes.iter().enumerate() {
            if k == last || k == first {
                continue;
            }
            let n = apply(&back, *p);
            let lowest = height(n).abs();
            let top = plus(point, n, -product(point, n));
            let x = product(top, normal) / (-product(top, point)).max(1e-30);
            let outside = (from - x).max(x - to).max(0.0);
            // The radius of its circle, when a height of 1 is at a distance of 1, is 1 / lowest.
            let above = 1.0 / (lowest * lowest) - outside * outside;
            if above > 0.0 {
                closest = closest.min(1.0 / above.sqrt());
            }
        }
        for rod in rods {
            let (a, b) = (height(apply(&back, rod.p)), height(apply(&back, rod.d)));
            let t = (-b / a).max(rod.low).min(rod.high);
            closest = closest.min((a + b * t) / (1.0 - t * t).max(1e-30).sqrt());
        }
        from = to;
    }
    closest /= MARGIN;
    if !(from > 0.0) || !(closest > 1e-6) {
        return None;
    }
    let along = |c: &Crossing| product(c.middle, plane) / height(c.middle);
    let least = copies.iter().map(along).fold(f64::INFINITY, f64::min);
    let colors: Vec<[f64; 3]> = walls.iter().map(|&w| faces[w].color()).collect();
    // Dividing the point by this makes 1 the closest that anything else gets, and distances smaller.
    for copy in &mut copies {
        copy.past *= closest;
        copy.reach *= closest;
    }
    Some(Cusp {
        turn,
        point: times(point, 1.0 / closest),
        width: from * closest,
        color: [0, 1, 2].map(|i| colors.iter().map(|c| c[i]).sum::<f64>() / colors.len() as f64),
        copies,
        sides: sides.iter().filter(|s| **s).count(),
        plane,
        // The sides are divided by the middle of each copy.
        from: (least - 0.05 * from) * closest,
    })
}
