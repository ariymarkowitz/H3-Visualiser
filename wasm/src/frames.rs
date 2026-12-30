//! Places to measure positions from, so that they are never large where the GPU works with them, as it
//! only has about 7 digits. There is one on each face, with more if it is long, and another at the camera.
//!
//! Gluing two faces takes the frame of one to the frame of the other. So going through a face doesn't change
//! a position in its frame at all.

use crate::faces::*;
use crate::hyperboloid::*;
use crate::math::*;
use std::f64::consts::PI;

/// A frame of a face.
pub struct Frame {
    pub face: usize,
    /// Takes the frame to the domain.
    pub place: M,
    /// The number of the matching frame of the paired face.
    pub next: Option<usize>,
    /// The faces that meet this one close to there.
    pub meeting: Vec<usize>,
    /// The numbers of all of the frames of the same face.
    pub same: std::ops::Range<usize>,
}

/// A point on a face, close to the middle of the domain. `edges` are the edges of the face.
fn point_on(face: usize, faces: &[Face], edges: &[&Line]) -> Point {
    let normal = faces[face].normal;
    let foot = on_hyperboloid(plus(ORIGIN, normal, -product(ORIGIN, normal)));
    if edges.is_empty() || faces.iter().enumerate().all(|(i, f)| i == face || product(f.normal, foot) < 0.0) {
        return foot;
    }
    // The nearest point of its edges, moved towards the others so that it isn't on the edge.
    let nearest: Vec<Point> = edges
        .iter()
        .map(|line| {
            let Rod { p, d, low, high } = line.rod;
            let inset = 0.1 * (high - low);
            on_hyperboloid(plus(p, d, (-d[3] / p[3]).max(low + inset).min(high - inset)))
        })
        .collect();
    let closest = *nearest.iter().min_by(|a, b| a[3].total_cmp(&b[3])).unwrap();
    let n = nearest.len() as f64;
    on_hyperboloid(nearest.iter().fold(times(closest, 1.0 / closest[3]), |sum, &q| plus(sum, q, 0.5 / (n * q[3]))))
}

/// How far apart the frames of a face are, and how far from the middle of the domain they go.
const SPACING: f64 = 1.5;
const FURTHEST: f64 = 6.0;
/// How far apart to place points along the edges, to work out what is near a face.
const SAMPLING: f64 = 0.4;

/// Points along a rod, not too far from the middle of the domain.
fn points_along(Rod { p, d, low, high }: Rod) -> Vec<Point> {
    let (from, to) = (low.max(-1.0).atanh().max(-9.0), high.min(1.0).atanh().min(9.0));
    let n = ((to - from) / SAMPLING).ceil().max(1.0);
    (0..=n as usize)
        .map(|i| {
            let t = from + (to - from) * i as f64 / n;
            plus(times(p, t.cosh()), d, t.sinh())
        })
        .filter(|q| q[3] < FURTHEST.cosh())
        .collect()
}

/// Points going from this one towards a point at infinity, not too far from the middle of the domain.
fn points_towards(start: Point, end: Point) -> impl Iterator<Item = Point> {
    let size = -product(start, end);
    (1..)
        .map(move |k| {
            let s = k as f64 * SPACING;
            plus(times(start, (-s).exp()), end, s.sinh() / size)
        })
        .take_while(|p| p[3] < FURTHEST.cosh())
}

/// Enough of these points that all of them are close to one, or to the start.
fn spread(start: Point, points: &[Point]) -> Vec<Point> {
    let mut chosen = vec![];
    let mut nearest: Vec<f64> = points.iter().map(|&q| -product(q, start)).collect();
    loop {
        let mut best = 0;
        for i in 1..nearest.len() {
            if nearest[i] > nearest[best] {
                best = i;
            }
        }
        if !nearest.get(best).is_some_and(|x| *x > SPACING.cosh()) {
            return chosen;
        }
        chosen.push(points[best]);
        for (x, &q) in nearest.iter_mut().zip(points) {
            *x = x.min(-product(q, points[best]));
        }
    }
}

/// Which faces meet this one close to each of these places on it. Any point close to an edge has to find
/// it from the place nearest to that point.
fn meetings(face: usize, places: &[Point], edges: &[&Line]) -> Vec<Vec<usize>> {
    let mut near: Vec<Vec<usize>> = vec![vec![]; places.len()];
    for line in edges {
        let [a, b] = line.faces;
        if a == b {
            continue;
        }
        let other = if a == face { b } else { a };
        let points = points_along(line.rod);
        let distances: Vec<Vec<f64>> =
            places.iter().map(|&place| points.iter().map(|&q| (-product(place, q)).max(1.0).acosh()).collect()).collect();
        // Past where the points stop, the nearest place could be any that is close to the last ones.
        let limits: Vec<f64> = (0..points.len())
            .map(|i| {
                let least = distances.iter().map(|d| d[i]).fold(f64::INFINITY, f64::min);
                least + if i == 0 || i == points.len() - 1 { 1.0 } else { 0.0 }
            })
            .collect();
        for (near, distances) in near.iter_mut().zip(&distances) {
            let close = distances.iter().zip(&limits).any(|(x, limit)| *x < SPACING + SAMPLING + 0.3 || x < limit);
            if (close || points.is_empty()) && !near.contains(&other) {
                near.push(other);
            }
        }
    }
    near
}

/// The frames of all the faces, in order. They are numbered from 1, as the camera's is number 0. `ends`
/// are the points at infinity in cusps that each face goes into without any edges.
pub fn frames(faces: &[Face], lines: &[Line], ends: impl Fn(usize) -> Vec<Point>) -> Vec<Frame> {
    let mut around: Vec<Vec<&Line>> = vec![vec![]; faces.len()];
    for line in lines {
        let [a, b] = line.faces;
        around[a].push(line);
        if a != b {
            around[b].push(line);
        }
    }
    let mut placed: Vec<Option<Vec<M>>> = vec![None; faces.len()];
    for (i, face) in faces.iter().enumerate() {
        if placed[i].is_some() {
            continue;
        }
        let middle = point_on(i, faces, &around[i]);
        let points: Vec<Point> = around[i].iter().filter(|l| !l.axis).flat_map(|l| points_along(l.rod)).collect();
        let deep = ends(i).into_iter().flat_map(|end| points_towards(middle, end));
        let places: Vec<M> = std::iter::once(middle).chain(deep).chain(spread(middle, &points)).map(boost).collect();
        if let Some(pair) = face.pair.filter(|&pair| pair != i) {
            placed[pair] = Some(places.iter().map(|place| face.element.mul(place)).collect());
        }
        placed[i] = Some(places);
    }
    let placed: Vec<Vec<M>> = placed.into_iter().flatten().collect();
    let mut total = 1;
    let numbers: Vec<_> = placed
        .iter()
        .map(|places| {
            total += places.len();
            total - places.len()..total
        })
        .collect();
    let mut out = vec![];
    for (i, face) in faces.iter().enumerate() {
        let points: Vec<Point> = placed[i].iter().map(|place| lorentz(place)[3]).collect();
        for (k, meeting) in meetings(i, &points, &around[i]).into_iter().enumerate() {
            out.push(Frame { face: i, place: placed[i][k], next: face.pair.map(|j| numbers[j].start + k), meeting, same: numbers[i].clone() });
        }
    }
    out
}

/// A part of a loop, or of the axis of a rotation.
#[derive(Clone, Copy, Debug)]
pub struct Piece {
    pub rod: Rod,
    pub radius: f64,
}

/// How far away a rod is, as cosh, from the product of its middle with a point and that of its direction.
fn nearest_on(rod: &Rod, a: f64, b: f64) -> f64 {
    let at = (-b / a).min(rod.high).max(rod.low);
    ((a + b * at) / (1.0 - at * at).max(1e-30).sqrt()).max(1.0)
}

/// An entry in a list of pieces: its number, with how far away it is above that. This matches inside.wgsl.
fn piece_entry(index: usize, cosh: f64, radius: f64) -> u32 {
    const DISTANCE_STEPS: f64 = 256.0;
    65536 * (DISTANCE_STEPS * (cosh.acosh() - radius).max(0.0)).min(65535.0) as u32 + index as u32
}

/// Part of the sphere of directions: a cell of a grid on a side of a cube.
pub struct Cell {
    pub middle: V3,
    /// How far it reaches from there.
    pub angle: f64,
    cosine: f64,
    sine: f64,
}

pub fn cells(grid: usize) -> Vec<Cell> {
    let mut out = vec![];
    for side in 0..6 {
        for (row, col) in (0..grid).flat_map(|row| (0..grid).map(move |col| (row as f64, col as f64))) {
            let at = |x: f64, y: f64| {
                let axis = side / 2;
                let mut v = [0.0; 3];
                v[axis] = if side % 2 == 1 { -1.0 } else { 1.0 };
                v[(axis + 1) % 3] = 2.0 * x / grid as f64 - 1.0;
                v[(axis + 2) % 3] = 2.0 * y / grid as f64 - 1.0;
                unit_vector(v)
            };
            let middle = at(col + 0.5, row + 0.5);
            let corners = [(0.0, 0.0), (1.0, 0.0), (0.0, 1.0), (1.0, 1.0)].map(|(x, y)| dot(at(col + x, row + y), middle).acos());
            // With room for rounding errors.
            let angle = 0.002 + corners.into_iter().fold(0.0, f64::max);
            out.push(Cell { middle, angle, cosine: angle.cos(), sine: angle.sin() });
        }
    }
    out
}

/// The directions from a frame are divided into the cells of a grid this wide on each side of a cube. This
/// matches inside.wgsl.
const GRID: usize = 3;
const CELLS: usize = 6 * GRID * GRID;
/// The start and end of a list of planes and of a list of pieces, for each cell.
const HEADER: usize = 4 * CELLS;

/// What can be seen from a frame.
#[derive(Default)]
pub struct Rows {
    /// The planes that a ray can leave by. They are in order of how close they get to it, and given so that
    /// the dot product with a point there is sinh of the distance outside.
    pub exits: Vec<[f32; 4]>,
    /// For each of those, the complex matrix taking this frame to the nearest frame of that face, and then
    /// the number of that frame, or -1 if there is no way through.
    pub steps: Vec<[f32; 12]>,
}

/// What is needed to work out what can be seen from any place in the domain.
pub struct Scene {
    /// Those of the faces, and then any other walls.
    planes: Vec<Point>,
    /// For each plane, the numbers of the first frame it leads to, and the last plus 1.
    into: Vec<[usize; 2]>,
    /// Where each frame is, and its middle, except for the camera's.
    places: Vec<(M, Point)>,
    pieces: Vec<Piece>,
    cells: Vec<Cell>,
}

impl Scene {
    pub fn new(faces: &[Face], planes: &[Point], frames: &[Frame], pieces: &[Piece]) -> Scene {
        let range = |i: usize| {
            let frames = frames.iter().find(|f| f.face == i && f.next.is_some());
            frames.map_or([0, 0], |f| [f.same.start, f.same.end])
        };
        Scene {
            planes: planes.to_vec(),
            into: (0..planes.len()).map(|i| if i < faces.len() { range(i) } else { [0, 0] }).collect(),
            places: frames.iter().map(|f| (f.place, lorentz(&f.place)[3])).collect(),
            pieces: pieces.to_vec(),
            cells: cells(GRID),
        }
    }

    /// As numbers, to pass to another thread.
    pub fn pack(&self) -> Vec<f64> {
        let mut out = vec![self.planes.len() as f64, self.places.len() as f64, self.pieces.len() as f64];
        out.extend(self.planes.iter().flatten());
        out.extend(self.into.iter().flatten().map(|&i| i as f64));
        out.extend(self.places.iter().flat_map(|(place, _)| flat(place)));
        for Piece { rod, radius } in &self.pieces {
            out.extend(rod.p.iter().chain(&rod.d).chain(&[rod.low, rod.high, *radius]));
        }
        out
    }

    pub fn unpack(data: &[f64]) -> Scene {
        let (counts, data) = data.split_at(3);
        let [planes, places, pieces] = [0, 1, 2].map(|i| counts[i] as usize);
        let four = |s: &[f64]| [s[0], s[1], s[2], s[3]];
        let (a, data) = data.split_at(4 * planes);
        let (b, data) = data.split_at(2 * planes);
        let (c, d) = data.split_at(8 * places);
        Scene {
            planes: a.chunks(4).map(four).collect(),
            into: b.chunks(2).map(|s| [s[0] as usize, s[1] as usize]).collect(),
            places: c.chunks(8).map(M::from_slice).map(|place| (place, lorentz(&place)[3])).collect(),
            pieces: d.chunks(11).take(pieces).map(|s| Piece { rod: Rod { p: four(s), d: four(&s[4..]), low: s[8], high: s[9] }, radius: s[10] }).collect(),
            cells: cells(GRID),
        }
    }

    /// Where the lists for the frames start, after where to find each of them.
    fn header(&self) -> usize {
        HEADER * (self.places.len() + 1)
    }

    /// The rows of each frame, and where to find which of them could be seen in each direction. Those of the
    /// camera are left empty.
    ///
    /// Each plane cuts off a disk of the sphere at infinity, and a ray only meets those planes whose disks
    /// it ends in. So for each frame and each cell of its directions, this has where to find the list of the
    /// planes whose disks reach the cell: the start and the end. After those for the cells are the same for
    /// the list of pieces that could be seen there. Then come the lists, of places in the frame's row, and
    /// of pieces, nearest first.
    pub fn all(&self) -> (Rows, Vec<u32>) {
        let mut rows = Rows { exits: vec![[0.0; 4]; self.planes.len()], steps: vec![[0.0; 12]; self.planes.len()] };
        let mut nearby = vec![0; self.header() + CELLS * (self.planes.len() + self.pieces.len())];
        for (i, (place, t)) in self.places.iter().enumerate() {
            let add = |k: usize, list: &[u32], nearby: &mut Vec<u32>| {
                let at = HEADER * (i + 1) + 2 * k;
                nearby[at] = nearby.len() as u32;
                nearby.extend(list);
                nearby[at + 1] = nearby.len() as u32;
            };
            for (k, list) in self.fill(place, &mut rows).iter().enumerate() {
                add(k, list, &mut nearby);
            }
            let entry = |(k, piece): (usize, &Piece)| {
                piece_entry(k, nearest_on(&piece.rod, -product(*t, piece.rod.p), -product(*t, piece.rod.d)), piece.radius)
            };
            let mut entries: Vec<u32> = self.pieces.iter().enumerate().map(entry).collect();
            entries.sort_unstable();
            add(CELLS, &entries, &mut nearby);
            let first = HEADER * (i + 1) + 2 * CELLS;
            for k in 1..CELLS {
                nearby.copy_within(first..first + 2, first + 2 * k);
            }
        }
        (rows, nearby)
    }

    /// What can be seen from the camera: its rows, which come first, where to find its lists, and those lists.
    /// They go at the place given.
    pub fn camera(&self, place: &M) -> (Rows, Vec<u32>, usize, Vec<u32>) {
        let mut rows = Rows::default();
        let start = self.header();
        let (mut ranges, mut lists) = (vec![], vec![]);
        for list in self.fill(place, &mut rows).iter().chain(&self.look(place)) {
            ranges.push((start + lists.len()) as u32);
            lists.extend(list);
            ranges.push((start + lists.len()) as u32);
        }
        (rows, ranges, start, lists)
    }

    /// Adds the rows of a frame, and gives which of them could be seen in each cell.
    fn fill(&self, frame: &M, rows: &mut Rows) -> Vec<Vec<u32>> {
        let [x, y, z, t] = lorentz(frame);
        let near: Vec<f64> = self.planes.iter().map(|&n| product(t, n)).collect();
        let mut order: Vec<usize> = (0..near.len()).collect();
        order.sort_by(|&i, &j| near[j].total_cmp(&near[i]));
        let mut lists: Vec<Vec<u32>> = vec![vec![]; CELLS];
        for (k, i) in order.into_iter().enumerate() {
            let n = self.planes[i];
            let out = [product(x, n), product(y, n), product(z, n)];
            rows.exits.push([out[0], out[1], out[2], near[i]].map(|x| x as f32));
            // The angle the disk reaches is the one with this cosine.
            let size = (1.0 + near[i] * near[i]).sqrt();
            let (cosine, sine) = (-near[i] / size, 1.0 / size);
            for (cell, list) in self.cells.iter().zip(&mut lists) {
                // If the angles add up to more than half a turn, it reaches everywhere.
                let all = cosine < 0.0 && -cosine >= cell.cosine;
                if all || dot(cell.middle, out) > size * (cosine * cell.cosine - sine * cell.sine) {
                    list.push(k as u32);
                }
            }
            let mut step = [0.0; 12];
            step[8] = -1.0;
            let [first, end] = self.into[i];
            let mut most = f64::NEG_INFINITY;
            for number in first..end {
                let (place, at) = &self.places[number - 1];
                let near = product(*at, t);
                if near > most {
                    most = near;
                    step[..8].copy_from_slice(&flat(&place.inv().mul(frame)));
                    step[8] = number as f64;
                }
            }
            rows.steps.push(step.map(|x| x as f32));
        }
        lists
    }

    /// Which pieces can be seen from a place, for each cell of the directions.
    fn look(&self, place: &M) -> Vec<Vec<u32>> {
        let [x, y, z, t] = lorentz(place);
        let mut lists: Vec<Vec<u32>> = vec![vec![]; CELLS];
        for (k, Piece { rod, radius }) in self.pieces.iter().enumerate() {
            // How far it is, at this distance along it: cosh is a cosh s + b sinh s.
            let cosh = nearest_on(rod, -product(t, rod.p), -product(t, rod.d));
            let entry = piece_entry(k, cosh, *radius);
            // The angle that its thickness adds.
            let sine = radius.sinh() / (cosh * cosh - 1.0).sqrt();
            let extra = if sine < 1.0 { sine.asin() } else { PI };
            let [u, v] = [rod.low, rod.high].map(|s| {
                let q = plus(rod.p, rod.d, s);
                let w = [product(x, q), product(y, q), product(z, q)];
                scale(w, 1.0 / length(w).max(1e-30))
            });
            let n = cross(u, v);
            let size = length(n);
            let along = dot(u, v);
            for (cell, list) in self.cells.iter().zip(&mut lists) {
                // The angle from the middle of the cell to the nearest point of the arc from u to v.
                let (at_u, at_v) = (dot(cell.middle, u), dot(cell.middle, v));
                let between = size > 1e-9 && at_u > along * at_v && at_v > along * at_u;
                let away = if between { (dot(cell.middle, n) / size).abs().min(1.0).asin() } else { at_u.max(at_v).clamp(-1.0, 1.0).acos() };
                if away <= cell.angle + extra {
                    list.push(entry);
                }
            }
        }
        for list in &mut lists {
            list.sort_unstable();
        }
        lists
    }
}
