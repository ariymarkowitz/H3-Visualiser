//! What is needed to draw the quotient by a group from inside. The camera stays in the Dirichlet domain, and
//! goes in through the paired face when it leaves by another. See src/lib/gpu/inside.wgsl.

use crate::cusps::{cusps, Cusp};
use crate::domain::Domain;
use crate::faces::*;
use crate::frames::{cells, frames, Piece, Scene};
use crate::hyperboloid::*;
use crate::math::*;
use crate::openings::Opening;
use crate::{ruler::ruler, signs::signs, sky::sky};
use std::f64::consts::PI;

const LOOP_RADIUS: f64 = 0.03;
/// Two tubes are the same if they are closer together than this part of their radius.
const SAME: f64 = 0.2;
/// Matches inside.wgsl.
const AXIS_RADIUS: f64 = 0.0286;
const MAX_PIECES: usize = 128;
/// The shortest axes to draw, in the Klein model.
const SHORTEST_AXIS: f64 = 1e-3;
/// How far from the middle the camera can always go, if it isn't past where the domain would be cut next.
const MIN_REACH: f64 = 4.0;
/// Along each side of the grid of directions for the arcs. Matches inside.wgsl.
const ARC_GRID: usize = 8;

/// The buffers all match structs in inside.wgsl.
#[derive(Default)]
pub struct Inside {
    pub frames: Vec<[f32; 32]>,
    /// The first entry of the color is the number of an isometry instead, or -1 for the axis of a rotation.
    pub pieces: Vec<[f32; 16]>,
    pub neighbors: Vec<[f32; 4]>,
    pub exits: Vec<[f32; 4]>,
    pub steps: Vec<[f32; 12]>,
    /// The lists from `Scene::all`, and then those of the arcs.
    pub nearby: Vec<u32>,
    /// The number of the surface that each of the openings is part of.
    pub sky: Vec<u32>,
    pub ruler: Vec<f32>,
    pub signs: Vec<[f32; 12]>,
    /// The planes where the domain would be cut next.
    pub walls: Vec<Point>,
    pub scene: Vec<f64>,
    /// The vertex, then how far the domain goes towards an unfinished place on the sphere, or 0 if there is
    /// none, then where the lists of the arcs start.
    pub other: Vec<f64>,
}

fn floats<const N: usize, const K: usize>(x: [f64; N]) -> [f32; K] {
    std::array::from_fn(|i| x[i] as f32)
}

/// What the frame of a face sees of something in the domain.
fn seen(from: &Lorentz, p: Point) -> Point {
    apply(&inverse(from), p)
}

/// Which arc around the openings is the nearest to a direction in one of them.
pub fn nearest_arc(openings: &[Opening], v: V3) -> Option<usize> {
    let mut nearest = f64::INFINITY;
    let mut out = None;
    for (i, o) in openings.iter().enumerate() {
        let (plane, arc) = (o.plane.map(f64::from), o.arc.map(f64::from));
        let n = space(plane);
        let height = dot(n, v).clamp(-1.0, 1.0);
        let side = sub(v, scale(n, height));
        if dot(side, space(arc)) < arc[3] * length(side) {
            continue;
        }
        let distance = height.acos() - plane[3].acos();
        if distance < nearest {
            (nearest, out) = (distance, Some(i));
        }
    }
    out
}

/// Whether a direction is towards an unfinished opening. This is isUnfinished in inside.wgsl for a point in the
/// domain.
fn is_unfinished(openings: &[Opening], v: V3) -> bool {
    // The unfinished ones come first.
    nearest_arc(openings, v).or(Some(0)).and_then(|i| openings.get(i)).is_some_and(|o| o.unfinished[0] > 0.0)
}

/// For each cell of a finer grid, which of the arcs around the openings could be the nearest one to a place on
/// the sphere there, leaving out the unfinished ones, which come first. It has the start and end of each list,
/// counting from `start`, and then the lists.
fn nearest_arcs(openings: &[Opening], start: usize) -> Vec<u32> {
    let cells = cells(ARC_GRID);
    let lists_start = start + 2 * cells.len();
    let (mut ranges, mut lists) = (vec![], vec![]);
    let arcs: Vec<(V3, V3, [f64; 2], [V3; 2])> = openings
        .iter()
        .map(|o| {
            let (plane, arc) = (o.plane.map(f64::from), o.arc.map(f64::from));
            let (n, off, a, extent) = (space(plane), plane[3], space(arc), arc[3]);
            let (radius, sine) = ((1.0 - off * off).sqrt(), (1.0 - extent * extent).max(0.0).sqrt());
            let across = cross(n, a);
            let ends = [-1.0, 1.0].map(|s| [0, 1, 2].map(|k| off * n[k] + radius * (extent * a[k] + s * sine * across[k])));
            (n, a, [off.acos(), extent], ends)
        })
        .collect();
    for cell in cells {
        let v = cell.middle;
        // How far it is from each arc.
        let distances: Vec<f64> = arcs
            .iter()
            .map(|(n, a, [angle, extent], ends)| {
                let height = dot(*n, v).clamp(-1.0, 1.0);
                let side = sub(v, scale(*n, height));
                if dot(side, *a) >= extent * length(side) {
                    (height.acos() - angle).abs()
                } else if *extent < 1.0 {
                    dot(ends[0], v).max(dot(ends[1], v)).min(1.0).acos()
                } else {
                    f64::INFINITY
                }
            })
            .collect();
        let nearest = distances.iter().copied().fold(PI, f64::min);
        ranges.push((lists_start + lists.len()) as u32);
        // Moving by an angle can't change how far it is to anything by more than that.
        let close = |i: &usize| openings[*i].unfinished[0] == 0.0 && distances[*i] <= nearest + 2.0 * cell.angle + 1e-3;
        lists.extend((0..arcs.len()).filter(close).map(|i| i as u32));
        ranges.push((lists_start + lists.len()) as u32);
    }
    ranges.extend(lists);
    ranges
}

/// Moves the start of a rod to the middle of the part of it in the domain, so that it is accurate there. Its
/// ends are given as distances. None if none of it is in the domain.
fn clip(Rod { p, d, low, high }: Rod, faces: &[Face]) -> Option<Rod> {
    let reach = (1.01 * LOOP_RADIUS).sinh();
    let (mut from, mut to) = (low, high);
    for face in faces {
        // At a distance t along it, this is how far it is past the face: a e^t + b e^-t < reach.
        let (at, speed) = (product(face.normal, p), product(face.normal, d));
        let (a, b) = ((at + speed) / 2.0, (at - speed) / 2.0);
        let square = reach * reach - 4.0 * a * b;
        if square < 0.0 {
            if a > 0.0 {
                return None;
            }
            continue;
        }
        let root = reach + square.sqrt();
        if a > 0.0 {
            to = to.min((root / (2.0 * a)).ln());
        }
        if b > 0.0 {
            from = from.max((2.0 * b / root).ln());
        }
    }
    if from > to {
        return None;
    }
    let t = (from + to) / 2.0;
    let q = on_hyperboloid(plus(times(p, t.cosh()), d, t.sinh()));
    let along = plus(times(d, t.cosh()), p, t.sinh());
    Some(Rod { p: q, d: unit_normal(plus(along, q, product(along, q))), low: low - t, high: high - t })
}

/// The edges of the tree from its middle, one for each isometry, with the number of that. In the quotient they
/// are loops. Going through a face moves an edge to another copy of it, so this finds all of the copies that are
/// in the domain. That includes those with only their side in it, as they are thick. Also gives the middle of
/// the tree.
fn loops(gens: &[M], base: &M, faces: &[Face]) -> (Vec<(Piece, usize)>, Point) {
    let mut out = vec![];
    let origin = lorentz(&base.inv())[3];
    let mut start = origin;
    let mut to_domain = vec![];
    for _ in 0..500 {
        let Some(face) = furthest(faces, start) else { break };
        start = apply(&face.pairing, start);
        to_domain.push(&face.pairing);
    }
    for (index, g) in gens.iter().enumerate() {
        let moved = apply(&lorentz(&base.inv().mul(g).mul(base)), origin);
        let end = to_domain.iter().fold(moved, |end, pairing| apply(pairing, end));
        let cosh = -product(start, end);
        if !(cosh > 1.0 + 1e-9) {
            continue;
        }
        let length = cosh.acosh();
        let d = times(plus(end, start, -cosh), 1.0 / length.sinh());
        let mut copies: Vec<Rod> = clip(Rod { p: start, d, low: 0.0, high: length }, faces).into_iter().collect();
        let mut k = 0;
        while k < copies.len() {
            for face in faces {
                if copies.len() >= MAX_PIECES.div_ceil(gens.len()) {
                    break;
                }
                let Rod { p, d, low, high } = copies[k];
                let Some(copy) = clip(Rod { p: apply(&face.pairing, p), d: apply(&face.pairing, d), low, high }, faces) else { continue };
                // They start from the middle of what is in the domain, so if two are the same then they start
                // from the same point, though they could go opposite ways. If the group isn't quite discrete, or
                // the domain is unfinished, going around an edge of it can bring one back slightly to the side,
                // so ones that nearly fill the same space count as the same.
                let near = |a: Point, b: Point, sign: f64| {
                    plus(a, b, -sign).iter().map(|x| x * x).sum::<f64>().sqrt() < SAME * LOOP_RADIUS * copy.p[3]
                };
                if !copies.iter().any(|c| near(c.p, copy.p, 1.0) && (near(c.d, copy.d, 1.0) || near(c.d, copy.d, -1.0))) {
                    copies.push(copy);
                }
            }
            k += 1;
        }
        out.extend(copies.into_iter().map(|rod| {
            let rod = Rod { low: rod.low.tanh(), high: rod.high.tanh(), ..rod };
            (Piece { rod, radius: LOOP_RADIUS }, index)
        }));
    }
    (out, start)
}

/// What the frame of a face needs to know about a cusp the face leads into, starting with the length. Matches
/// skipWalls in inside.wgsl. The points are given so that a dot product is minus the product.
fn cusp_data(place: &M, frame: &Lorentz, cusp: &Cusp) -> Vec<[f32; 4]> {
    let towards = |p: Point| times(negated(seen(frame, p)), -1.0);
    let turn = flat(&place.inv().mul(&cusp.turn.mul(place)));
    let [r, g, b] = cusp.color;
    let mut out = vec![
        [6.0 + 2.0 * cusp.copies.len() as f64, cusp.sides as f64, cusp.from, 0.0],
        [turn[0], turn[1], turn[2], turn[3]],
        [turn[4], turn[5], turn[6], turn[7]],
        towards(cusp.point),
        [r, g, b, cusp.width],
        negated(seen(frame, cusp.plane)),
    ];
    for copy in &cusp.copies {
        out.push(towards(copy.middle));
        out.push([copy.past, copy.reach * copy.reach, -0.5 * product(copy.middle, cusp.point), 0.0]);
    }
    out.into_iter().map(floats).collect()
}

impl Inside {
    /// Nothing if there isn't enough of a domain to go inside.
    pub fn build(domain: &Domain, input: &[M]) -> Inside {
        if !domain.complete && domain.outline.is_empty() {
            return Inside::default();
        }
        let faces = &domain.faces;
        let gens: Vec<M> = input.iter().filter_map(M::normalized).collect();
        let base = M::from_slice(&domain.base.map(f64::from));
        let walls: Vec<Point> = domain.cuts.iter().map(|cut| cut.map(f64::from)).map(|cut| times(cut, 1.0 / (1.0 - cut[3] * cut[3]).sqrt())).collect();
        let mut planes: Vec<Point> = faces.iter().map(|f| f.normal).collect();
        let is_unfinished = |v: V3| is_unfinished(&domain.openings, v);
        let mut reach = 0.0;
        let mut signs_found = vec![];
        if domain.is_infinite() {
            reach = walls.iter().map(|w| w[3].asinh()).fold(MIN_REACH, f64::max);
            let edges = domain.openings[..domain.unfinished()].iter().map(|o| {
                let angle = f64::from(o.plane[3]).acos() + 1e-3;
                unit_vector([0, 1, 2].map(|k| angle.cos() * f64::from(o.plane[k]) + angle.sin() * f64::from(o.arc[k])))
            });
            signs_found = signs(&planes, &walls, edges.collect(), reach, is_unfinished);
        }
        planes.extend(&walls);

        let lines = lines(faces);
        let (loops, vertex) = loops(&gens, &base, faces);
        let mut pieces: Vec<(Piece, f32)> = loops.into_iter().map(|(piece, index)| (piece, index as f32)).collect();
        for Line { rod, .. } in lines.iter().filter(|l| l.axis && l.rod.high - l.rod.low >= SHORTEST_AXIS) {
            pieces.push((Piece { rod: Rod { low: rod.low - 0.01, high: rod.high + 0.01, ..*rod }, radius: AXIS_RADIUS }, -1.0));
        }
        let rods: Vec<Rod> = pieces.iter().map(|p| p.0.rod).collect();
        let cusps = cusps(faces, &planes, &rods, is_unfinished);
        let found = frames(faces, &lines, |face| cusps[face].iter().map(|c| c.point).collect());

        // The camera's frame isn't on a face, and its place is set for each picture.
        let mut data = vec![[0.0; 32]];
        // The planes that meet each face.
        let mut neighbors: Vec<[f32; 4]> = vec![];
        for frame in &found {
            let face = &faces[frame.face];
            let place = lorentz(&frame.place);
            let start = neighbors.len();
            neighbors.extend(frame.meeting.iter().map(|&f| floats(negated(seen(&place, faces[f].normal)))));
            let end = neighbors.len();
            // The other frames of the face, nearest first: where each is, its number, and what takes this frame
            // to it.
            let mut others: Vec<(Point, M, usize)> = frame
                .same
                .clone()
                .map(|number| (number, &found[number - 1].place))
                .filter(|(_, place)| !std::ptr::eq(*place, &frame.place))
                .map(|(number, place)| (lorentz(&frame.place.inv().mul(place))[3], place.inv().mul(&frame.place), number))
                .collect();
            others.sort_by(|a, b| a.0[3].total_cmp(&b.0[3]));
            for (at, to, number) in others {
                let to = flat(&to);
                neighbors.extend([floats(negated(at)), floats::<8, 4>(to), floats([to[4], to[5], to[6], to[7]]), [number as f32, 0.0, 0.0, 0.0]]);
            }
            let cusps_start = neighbors.len();
            neighbors.extend(cusps[frame.face].iter().flat_map(|c| cusp_data(&frame.place, &place, c)));

            let mut out = [0.0; 32];
            out[..8].copy_from_slice(&flat(&frame.place));
            out[8..12].copy_from_slice(&negated(seen(&place, face.normal)));
            out[12..15].copy_from_slice(&face.color());
            out[15] = if turns(&face.element) { 1.0 - face.element.trace().re.powi(2) / 4.0 } else { 0.0 };
            out[16..24].copy_from_slice(&flat(&frame.place.inv().mul(&face.element.mul(&frame.place))));
            for (i, at) in [start, end, cusps_start, neighbors.len()].into_iter().enumerate() {
                out[24 + i] = at as f64;
            }
            out[28] = frame.next.map_or(-1.0, |n| n as f64);
            data.push(floats(out));
        }

        let shapes: Vec<Piece> = pieces.iter().map(|p| p.0).collect();
        let scene = Scene::new(faces, &planes, &found, &shapes);
        let (rows, mut nearby) = scene.all();
        let arc_lists = nearby.len();
        nearby.extend(nearest_arcs(&domain.openings, arc_lists));
        Inside {
            frames: data,
            pieces: pieces
                .iter()
                .map(|(Piece { rod, radius }, index)| {
                    let mut out = [0.0; 16];
                    out[..4].copy_from_slice(&floats::<4, 4>(to_pair(plus(rod.p, rod.d, 1.0))));
                    out[4..8].copy_from_slice(&floats::<4, 4>(to_pair(plus(rod.p, rod.d, -1.0))));
                    out[8] = *index;
                    out[11..14].copy_from_slice(&[*radius as f32, rod.low as f32, rod.high as f32]);
                    out
                })
                .collect(),
            neighbors,
            exits: rows.exits,
            steps: rows.steps,
            nearby,
            sky: sky(domain, &gens, &base),
            ruler: ruler(faces),
            signs: signs_found
                .iter()
                .map(|s| {
                    let mut out = [0.0; 12];
                    out[..8].copy_from_slice(&flat(&s.to_sign));
                    out[8] = s.size;
                    // cosh of how far from the middle to start looking for it.
                    out[9] = (s.place[3].acosh() - 2.0 * s.size).max(0.0).cosh();
                    out[10] = s.curve;
                    floats(out)
                })
                .collect(),
            walls,
            scene: scene.pack(),
            other: vec![vertex[0], vertex[1], vertex[2], vertex[3], reach, arc_lists as f64],
        }
    }
}
