//! Finds the part of the Cayley graph that is big enough to see.
//!
//! Following words in the generators and stopping where the edges get short can miss whole branches, as a word
//! can go far out and come back. So for a discrete group, the search takes other steps: the elements that glue the
//! faces of the Dirichlet domain. Any vertex but the first is closer to the origin after one of those, so each is
//! found by steps that only go outwards, and it can stop at a distance without missing any. Until the domain is
//! known, or if it isn't finished, the elements that move the origin least are nearly always as good.
//!
//! If the group isn't discrete there is no end of vertices near the origin, so then it does follow words.
//!
//! The search takes a while for a large graph. But if the generators only change a little, so
//! does the graph: its vertices are mostly the same words. So a finished one can be moved to
//! fit new generators, which is much quicker than searching again.

use std::cmp::Reverse;
use std::collections::BinaryHeap;

use crate::discrete::{find_dense_translations, find_proof, find_proof_in_words, product};
use crate::domain::translation;
use crate::math::*;

/// Matrices that agree to within this, up to sign, are the same element of PSL(2, ℂ).
const MAT_EPSILON: f64 = 1e-6;
/// Grid spacing in the ball for bucketing vertices. Matrix comparison decides
/// equality, so this only sets bucket size.
const CELL_SIZE: f64 = 1e-3;
/// Generators with simple entries put many points exactly on half-cells. An
/// irrational offset moves the cell boundaries off them.
const CELL_OFFSET: f64 = std::f64::consts::SQRT_2;
/// Points this close to a cell boundary (in cells) are looked up on both sides,
/// so float noise can't hide a match.
const CELL_MARGIN: f64 = 1e-4;
const EMPTY: u32 = u32::MAX;
const NO_GEN: u8 = u8::MAX;
/// The part of the second number of an edge that is a vertex.
const INDEX_MASK: u32 = 0x0fffffff;

/// How many elements to look at for those that move the origin least, and how many of those to use.
const TRIES: usize = 500;
const NEAREST: usize = 12;
/// The most faces to use. Those of a finished domain hardly ever have more.
const MAX_FACES: usize = 100;
/// The search goes through the vertices in order of distance, to within one over this.
const SHELLS: f64 = 20.0;
/// If there are too many vertices for those with edges this long, the group is unlikely to be discrete.
const DENSE_SIZE: f64 = 0.04;
/// An edge counts as longer than it is if its generator moves the origin less than an edge with this for sinh of
/// half its length. Otherwise there might be nothing to see.
const SHORT: f64 = 0.25;
/// How far apart to look along an edge for the copies of the domain it goes through.
const STRIDE: f64 = 0.02;
/// The longest words to follow if the group isn't discrete.
pub const DEPTH: u32 = 10;
/// The powers of a generator can leave the graph and come back, but not for longer than this.
const MAX_GAP: usize = 100;

pub struct Generator {
    pub m: M,
    /// 2 * (index of the input matrix), plus 1 if this is its inverse.
    pub label: u32,
    /// Index of the generator equal to this one's inverse.
    pub(crate) inverse: u8,
    /// Hyperbolic length of this generator's edges.
    pub length: f64,
}

/// Pairs each matrix with its inverse. An element equal to an earlier one (e.g.
/// g⁻¹ for an involution g) would repeat its edges, so it is dropped, as is the
/// identity.
pub fn symmetric_generators(input: &[M]) -> Vec<Generator> {
    let mut gens: Vec<Generator> = vec![];
    for (k, g) in input.iter().enumerate() {
        let Some(m) = g.normalized() else { continue };
        for (i, m) in [m, m.inv()].into_iter().enumerate() {
            if m.is_identity(MAT_EPSILON) || gens.iter().any(|h| h.m.same(&m, MAT_EPSILON)) {
                continue;
            }
            let length = m.orbit_point().0.max(1.0).acosh();
            gens.push(Generator { m, label: (2 * k + i) as u32, inverse: NO_GEN, length });
        }
    }
    for i in 0..gens.len() {
        let inv = gens[i].m.inv();
        gens[i].inverse = gens.iter().position(|h| h.m.same(&inv, MAT_EPSILON)).map_or(NO_GEN, |j| j as u8);
    }
    gens
}

struct Vertex {
    m: M,
    ball: V3,
    /// Only when following words: the longest edge reaching this vertex, or about how long they are nearby if that
    /// is longer.
    size: f64,
    cell: u32,
    /// The move that first reached this vertex, and the vertex it was reached from.
    step: u16,
    parent: u32,
    /// Whether the search has found it, and not only as the far end of an edge.
    reached: bool,
    /// Which generators' edges from here there are, as bits.
    edges: u8,
}

/// An element that the search moves by, as a word in the labels of the generators.
struct Move {
    m: M,
    word: Vec<u8>,
}

/// The edges of a generator, for finding those near a vertex.
struct Edges {
    gen: usize,
    /// cosh of the furthest that a vertex can be if a long enough edge goes through its copy of the domain.
    reach: f64,
    /// The shortest to draw.
    least: f64,
    /// The moves to where those edges start.
    starts: Vec<u16>,
}

/// The input matrices and their inverses, by label.
fn letters(input: &[M]) -> Vec<M> {
    input.iter().map(|m| m.normalized().unwrap_or(M::ID)).flat_map(|m| [m, m.inv()]).collect()
}

fn invert(word: &[u8]) -> Vec<u8> {
    word.iter().rev().map(|x| x ^ 1).collect()
}

fn join(a: &[u8], b: &[u8]) -> Vec<u8> {
    let cancelled = a.iter().rev().zip(b).take_while(|(x, y)| **x == **y ^ 1).count();
    [&a[..a.len() - cancelled], &b[cancelled..]].concat()
}

/// Adds the move and its inverse, unless they are there already.
fn add_moves(moves: &mut Vec<Move>, m: M, word: Vec<u8>) {
    for (m, word) in [(m, word.clone()), (m.inv(), invert(&word))] {
        if !m.is_identity(MAT_EPSILON) && !moves.iter().any(|x| x.m.same(&m, tolerance(m.orbit_point().0))) {
            moves.push(Move { m, word });
        }
    }
}

/// Kept across builds so its memory is reused.
#[derive(Default)]
pub struct Tree {
    pub gens: Vec<Generator>,
    /// If the search went outwards, this has the identity, then the generators, then any others.
    moves: Vec<Move>,
    vertices: Vec<Vertex>,
    /// Open-addressing hash table of vertex ids, keyed by cell.
    table: Vec<u32>,
    /// Per vertex: hyperboloid v (t follows from it), and its marks; see `mark`.
    pub gpu_vertices: Vec<[f32; 4]>,
    /// Per edge: start vertex, and end vertex with the generator in the top 4 bits.
    pub gpu_edges: Vec<[u32; 2]>,
    /// The edges that aren't how one of their ends was found. They may not fit once the generators change.
    closing: Vec<u32>,
    /// The ones among them that don't fit since the tree was moved, and the edges without them.
    broken: Vec<u32>,
    fitting: Vec<[u32; 2]>,
    /// Whether the search stopped early because it hit the vertex limit. The nearest vertices come first.
    pub truncated: bool,
}

/// How close matrices have to be to be the same element, if they move the origin by
/// acosh(t). Entries grow with t, and float error grows with them.
fn tolerance(t: f64) -> f64 {
    MAT_EPSILON * t.sqrt().max(1.0)
}

fn slot(cell: u32, len: usize) -> usize {
    (cell.wrapping_mul(0x9e3779b1) >> (32 - len.trailing_zeros())) as usize
}

fn hash_cell(x: i32, y: i32, z: i32) -> u32 {
    (x.wrapping_mul(73856093) ^ y.wrapping_mul(19349663) ^ z.wrapping_mul(83492791)) as u32
}

impl Tree {
    /// Finds the vertices with edges at least `min_size` long in the ball. The faces are words for the elements that
    /// glue the domain, if they are known. Those of a similar group will do.
    pub fn build(&mut self, input: &[M], faces: &[Vec<u8>], min_size: f64, max_vertices: usize) {
        if self.go_outwards(input, faces, min_size, max_vertices) {
            self.mark(input);
        } else {
            // With more room, it might turn out to be discrete.
            let truncated = self.truncated;
            self.build_by_words(input, DEPTH, min_size, max_vertices);
            self.truncated |= truncated;
        }
    }

    /// Finds the elements within `depth` generators of the identity. Elements
    /// whose edges are all shorter than `min_size` in the ball are not expanded,
    /// unless that is only because their generators hardly move anything.
    pub fn build_by_words(&mut self, input: &[M], depth: u32, min_size: f64, max_vertices: usize) {
        self.start(input);
        self.moves = self.gens.iter().map(|g| Move { m: g.m, word: vec![g.label as u8] }).collect();
        self.follow_words(depth, min_size, max_vertices);
        self.mark(input);
    }

    /// Marks the vertices that can be reached without some of the input matrices, so that the
    /// edges of those can be hidden along with everything past them: 1 if it only takes the
    /// first, 2 if it only takes the second, 4 for the origin, and 8 for all of them.
    fn mark(&mut self, input: &[M]) {
        let mut marks = vec![8u8; self.vertices.len()];
        marks[0] = 15;
        for (k, m) in input.iter().enumerate().filter_map(|(k, m)| Some((k, m.normalized()?))) {
            // Those are its powers.
            for step in [m, m.inv()] {
                let (mut at, mut missed) = (step, 0);
                while missed < MAX_GAP {
                    match self.find_element(&at) {
                        Some(v) if marks[v] >> k & 1 == 1 => break,
                        Some(v) => {
                            marks[v] |= 1 << k;
                            missed = 0;
                        }
                        None => missed += 1,
                    }
                    at = at.mul(&step);
                }
            }
        }
        for (vertex, mark) in self.gpu_vertices.iter_mut().zip(marks) {
            vertex[3] = mark as f32;
        }
    }

    fn start(&mut self, input: &[M]) {
        self.gens = symmetric_generators(input);
        self.clear();
    }

    /// Leaves only the vertex at the origin.
    fn clear(&mut self) {
        self.vertices.clear();
        self.gpu_vertices.clear();
        self.gpu_edges.clear();
        self.closing.clear();
        self.broken.clear();
        self.truncated = false;
        if self.table.is_empty() {
            self.table = vec![EMPTY; 1 << 12];
        } else {
            self.table.fill(EMPTY);
        }
        self.find_or_add(M::ID, 0, 0);
        self.vertices[0].reached = true;
    }

    fn follow_words(&mut self, depth: u32, min_size: f64, max_vertices: usize) {
        // How much shorter an edge can be than those before it, past each generator.
        let shorter: Vec<f64> = self.gens.iter().map(|g| (-g.length).exp()).collect();

        self.vertices[0].size = 1.0;

        // Ids are assigned in discovery order, so each level is a range of ids.
        let mut level_start = 0;
        for _ in 0..depth {
            let level_end = self.vertices.len();
            for v in level_start..level_end {
                let Vertex { m, ball, size, step, .. } = self.vertices[v];
                if size < min_size {
                    continue;
                }
                if self.vertices.len() + self.gens.len() > max_vertices {
                    self.truncated = true;
                    return;
                }
                for gi in 0..self.gens.len() {
                    // Stepping back to the parent would find it already expanded.
                    if v > 0 && self.gens[step as usize].inverse == gi as u8 {
                        continue;
                    }
                    let n = self.vertices.len();
                    let w = self.find_or_add(m.mul(&self.gens[gi].m), gi as u16, v as u32);
                    if w <= v {
                        // w was expanded before v and drew this edge then.
                        continue;
                    }
                    let vertex = &mut self.vertices[w];
                    let d = sub(vertex.ball, ball);
                    // The edges at w can be much longer than this one, if this generator hardly
                    // moves the origin. Those at v are at most this much longer.
                    let nearby = size * shorter[gi];
                    // If w isn't new, a longer edge can still save it from pruning.
                    vertex.size = vertex.size.max(dot(d, d).sqrt()).max(nearby);
                    if w < n {
                        self.closing.push(self.gpu_edges.len() as u32);
                    }
                    self.gpu_edges.push([v as u32, w as u32 | (gi as u32) << 28]);
                }
            }
            level_start = level_end;
            if level_start == self.vertices.len() {
                break;
            }
        }
    }

    /// The elements that move the origin least, among those that a short search finds, always going on from the
    /// nearest. Any that fix it are extra. This leaves the graph with only its first vertex.
    fn nearest(&mut self) -> Vec<Move> {
        let mut queue = BinaryHeap::from([(Reverse(0u64), 0usize)]);
        for _ in 0..TRIES {
            let Some((_, v)) = queue.pop() else { break };
            for gi in 0..self.gens.len() {
                let n = self.vertices.len();
                let m = self.vertices[v].m.mul(&self.gens[gi].m);
                if self.find_or_add(m, gi as u16, v as u32) == n {
                    // The bits of positive numbers are in the same order as they are.
                    queue.push((Reverse(m.orbit_point().0.to_bits()), n));
                }
            }
        }
        let mut found: Vec<(f64, usize)> = self.vertices.iter().enumerate().skip(1).map(|(v, vertex)| (vertex.m.orbit_point().0, v)).collect();
        found.sort_by(|a, b| a.0.total_cmp(&b.0));
        let fixing = found.partition_point(|f| f.0 < 1.0 + 1e-9);
        let mut moves = vec![];
        for &(_, v) in found.iter().take(fixing + NEAREST) {
            let mut word = vec![];
            let mut at = v;
            while at > 0 {
                word.push(self.gens[self.vertices[at].step as usize].label as u8);
                at = self.vertices[at].parent as usize;
            }
            word.reverse();
            add_moves(&mut moves, self.vertices[v].m, word);
        }
        self.clear();
        moves
    }

    /// Where the edges of a generator are, from the copies of the domain that the one from the origin goes through.
    /// Any other moves it needs are added.
    fn edges_of(&mut self, gen: usize, steps: usize, min_size: f64) -> Edges {
        let Generator { m, label, length, .. } = self.gens[gen];
        let v = m.orbit_point().1;
        let stride = if length > 0.0 { translation(unit_vector(v), STRIDE) } else { M::ID };
        let backs: Vec<M> = self.moves[1..steps].iter().map(|s| s.m.inv()).collect();
        // The copies, by what takes the domain there.
        let mut copies = vec![(M::ID, vec![]), (m, vec![label as u8])];
        let (mut at, mut word) = copies[0].clone();
        // What takes the origin to the point, as seen from the copy it is in. So its numbers stay small.
        let mut place = M::ID;
        let mut furthest: f64 = 1.0;
        for _ in 0..=(length / STRIDE) as usize {
            loop {
                let next = backs.iter().map(|b| b.mul(&place).orbit_point().0).enumerate().min_by(|a, b| a.1.total_cmp(&b.1));
                match next {
                    Some((i, away)) if away < place.orbit_point().0 * (1.0 - 1e-9) => {
                        let step = &self.moves[i + 1];
                        at = at.mul(&step.m);
                        word = join(&word, &step.word);
                        place = backs[i].mul(&place);
                    }
                    _ => break,
                }
            }
            furthest = furthest.max(place.orbit_point().0);
            if !copies.iter().any(|c| c.0.same(&at, tolerance(at.orbit_point().0))) {
                copies.push((at, word.clone()));
            }
            place = place.mul(&stride);
        }
        let starts = copies.into_iter().map(|(m, word)| {
            let m = m.inv();
            let near = tolerance(m.orbit_point().0);
            self.moves.iter().position(|x| x.m.same(&m, near)).unwrap_or_else(|| {
                self.moves.push(Move { m, word: invert(&word) });
                self.moves.len() - 1
            }) as u16
        });
        let starts = starts.collect();
        // Between points at distances p and q, the length in the ball is sinh(length / 2) / (cosh(p / 2) cosh(q / 2)).
        // It is also at most 2 / cosh of the distance to the nearest point of the edge.
        let half = (length / 2.0).sinh();
        let by_ends = 2.0 * half.max(SHORT) / min_size - 1.0;
        let by_middle = ((2.0 / min_size).acosh() + furthest.max(1.0).acosh()).cosh();
        Edges { gen, reach: by_ends.min(by_middle), least: min_size * (half / SHORT).min(1.0), starts }
    }

    /// Returns false if the group doesn't seem to be discrete.
    fn go_outwards(&mut self, input: &[M], faces: &[Vec<u8>], min_size: f64, max_vertices: usize) -> bool {
        self.start(input);
        let nearest = self.nearest();
        let letters = letters(input);
        let gens: Vec<Approx> = self.gens.iter().map(|g| Approx::rounded(g.m)).collect();
        let near: Vec<Approx> = nearest.iter().map(|x| product(&letters, &x.word)).collect();
        if find_dense_translations(&gens).or_else(|| find_proof_in_words(&gens, 1)).or_else(|| find_proof(&gens, &near)).is_some() {
            return false;
        }
        // The identity is for edges that start where the search is.
        let mut moves = vec![Move { m: M::ID, word: vec![] }];
        moves.extend(self.gens.iter().map(|g| Move { m: g.m, word: vec![g.label as u8] }));
        for step in nearest {
            add_moves(&mut moves, step.m, step.word);
        }
        for word in faces.iter().take(MAX_FACES) {
            add_moves(&mut moves, product(&letters, word).m, word.clone());
        }
        self.moves = moves;
        let steps = self.moves.len();
        let step_points: Vec<(f64, V3)> = self.moves.iter().map(|x| x.m.orbit_point()).collect();
        // One of each pair of inverses.
        let firsts: Vec<usize> = (0..self.gens.len()).filter(|&gi| gi <= self.gens[gi].inverse as usize).collect();
        let kinds: Vec<Edges> = firsts.into_iter().map(|gi| self.edges_of(gi, steps, min_size)).collect();
        let reach = kinds.iter().map(|k| k.reach).fold(0.0, f64::max);

        // The vertices still to go on from, by distance. It can find a closer one than where it is.
        let mut shells: Vec<Vec<u32>> = vec![vec![0]];
        let mut shell = 0;
        while shell < shells.len() {
            let Some(v) = shells[shell].pop() else {
                shell += 1;
                continue;
            };
            if self.vertices.len() >= max_vertices {
                self.truncated = true;
                return 4.0 * (-(shell as f64) / SHELLS).exp() < DENSE_SIZE;
            }
            let m = self.vertices[v as usize].m;
            let t = m.orbit_point().0;
            for kind in kinds.iter().filter(|k| t <= k.reach) {
                self.add_edges(v, kind);
            }
            let back = m.inv().orbit_point().1;
            for (i, (s, point)) in step_points.iter().enumerate().skip(1) {
                // cosh of how far the next one is from the origin.
                let away = t * s - dot(back, *point);
                if away > reach {
                    continue;
                }
                let w = self.find_or_add(m.mul(&self.moves[i].m), i as u16, v);
                let vertex = &mut self.vertices[w];
                if !vertex.reached {
                    vertex.reached = true;
                    let at = (away.max(1.0).acosh() * SHELLS) as usize;
                    if at >= shells.len() {
                        shells.resize(at + 1, vec![]);
                    }
                    shells[at].push(w as u32);
                    shell = shell.min(at);
                }
            }
        }
        true
    }

    /// Adds the edges of a generator that go through the copy of the domain at a vertex.
    fn add_edges(&mut self, v: u32, kind: &Edges) {
        let Generator { m: gen, inverse, .. } = self.gens[kind.gen];
        // Rounding could hide which one is the inverse.
        let inverse = if inverse == NO_GEN { kind.gen as u8 } else { inverse };
        for &start in &kind.starts {
            let here = self.vertices[v as usize].m;
            let from = if start == 0 { here } else { here.mul(&self.moves[start as usize].m) };
            let to = from.mul(&gen);
            let [(s, a), (t, b)] = [from, to].map(|m| {
                let (t, v) = m.orbit_point();
                (t, scale(v, 1.0 / (t + 1.0)))
            });
            if length(sub(a, b)) < kind.least {
                continue;
            }
            let a = self.find_or_add(from, start, v) as u32;
            let b = self.find_or_add(to, kind.gen as u16 + 1, a) as u32;
            // They go outwards, as the color depends on which way.
            let (a, b, gi, back) = if t < s * (1.0 - 1e-9) { (b, a, inverse, kind.gen as u8) } else { (a, b, kind.gen as u8, inverse) };
            if self.vertices[a as usize].edges >> gi & 1 == 1 {
                continue;
            }
            self.vertices[a as usize].edges |= 1 << gi;
            self.vertices[b as usize].edges |= 1 << back;
            let found = |x: u32, from: u32, gi: u8| {
                let vertex = &self.vertices[x as usize];
                x > 0 && vertex.parent == from && vertex.step == gi as u16 + 1
            };
            if !found(b, a, gi) && !found(a, b, back) {
                self.closing.push(self.gpu_edges.len() as u32);
            }
            self.gpu_edges.push([a, b | (gi as u32) << 28]);
        }
    }

    /// Moves the tree that was built to fit other matrices, keeping the words of its vertices.
    /// Edges are left out if they no longer join the vertices that they should. Returns
    /// whether different edges are left out than before, or None if the matrices don't correspond to the generators
    /// of the tree or most of the edges no longer fit. Then it needs to be built again.
    ///
    /// This doesn't look for new vertices, or new relations.
    pub fn move_to(&mut self, input: &[M]) -> Option<bool> {
        let gens = symmetric_generators(input);
        let kind = |g: &Generator| (g.label, g.inverse);
        if self.vertices.is_empty() || !gens.iter().map(kind).eq(self.gens.iter().map(kind)) {
            return None;
        }
        self.gens = gens;
        let letters = letters(input);
        for step in &mut self.moves {
            step.m = step.word.iter().fold(M::ID, |m, &x| m.mul(&letters[x as usize]));
        }
        // Parents come first.
        for i in 1..self.vertices.len() {
            let Vertex { step, parent, .. } = self.vertices[i];
            let m = self.vertices[parent as usize].m.mul(&self.moves[step as usize].m);
            self.vertices[i].m = m;
            let v = m.orbit_point().1;
            let at = &mut self.gpu_vertices[i];
            *at = [v[0] as f32, v[1] as f32, v[2] as f32, at[3]];
        }

        let fits = |&edge: &u32| {
            let [v, w] = self.gpu_edges[edge as usize];
            let m = self.vertices[v as usize].m.mul(&self.gens[(w >> 28) as usize].m);
            m.same(&self.vertices[(w & INDEX_MASK) as usize].m, tolerance(m.orbit_point().0))
        };
        let broken: Vec<u32> = self.closing.iter().copied().filter(|e| !fits(e)).collect();
        if broken == self.broken {
            return Some(false);
        }
        // It would be full of holes.
        if 2 * broken.len() > self.gpu_edges.len() {
            return None;
        }
        self.broken = broken;
        self.fitting.clear();
        let mut start = 0;
        for &edge in &self.broken {
            self.fitting.extend_from_slice(&self.gpu_edges[start..edge as usize]);
            start = edge as usize + 1;
        }
        self.fitting.extend_from_slice(&self.gpu_edges[start..]);
        Some(true)
    }

    /// The edges to draw.
    pub fn edges(&self) -> &[[u32; 2]] {
        if self.broken.is_empty() { &self.gpu_edges } else { &self.fitting }
    }

    /// The vertex for this element, if it was found.
    fn find_element(&self, m: &M) -> Option<usize> {
        let (t, v) = m.orbit_point();
        self.find_at(m, t, scale(v, 1.0 / (t + 1.0)))
    }

    fn find_at(&self, m: &M, t: f64, ball: V3) -> Option<usize> {
        let pos = ball.map(|x| x / CELL_SIZE + CELL_OFFSET);
        let home = pos.map(|x| x.round() as i32);
        // For each axis, the neighbouring cell if it is within the margin.
        let near = pos.map(|x| {
            let f = x - x.round();
            if f > 0.5 - CELL_MARGIN { 1 } else if f < CELL_MARGIN - 0.5 { -1 } else { 0 }
        });
        let eps = tolerance(t);
        for corner in 0..8 {
            if (0..3).any(|i| corner >> i & 1 == 1 && near[i] == 0) {
                continue;
            }
            let at = |i: usize| home[i].wrapping_add(if corner >> i & 1 == 1 { near[i] } else { 0 });
            if let Some(id) = self.find(hash_cell(at(0), at(1), at(2)), m, eps) {
                return Some(id);
            }
        }
        None
    }

    /// The vertex for this element. If it is new, it was found by taking a step from another.
    fn find_or_add(&mut self, m: M, step: u16, parent: u32) -> usize {
        let (t, v) = m.orbit_point();
        let ball = scale(v, 1.0 / (t + 1.0));
        if let Some(id) = self.find_at(&m, t, ball) {
            return id;
        }
        let id = self.vertices.len();
        let [x, y, z] = ball.map(|x| (x / CELL_SIZE + CELL_OFFSET).round() as i32);
        let cell = hash_cell(x, y, z);
        self.vertices.push(Vertex { m, ball, size: 0.0, cell, step, parent, reached: false, edges: 0 });
        self.gpu_vertices.push([v[0] as f32, v[1] as f32, v[2] as f32, 0.0]);
        if 2 * self.vertices.len() > self.table.len() {
            self.table = vec![EMPTY; 2 * self.table.len()];
            for id in 0..=id {
                self.insert(id);
            }
        } else {
            self.insert(id);
        }
        id
    }

    fn find(&self, cell: u32, m: &M, eps: f64) -> Option<usize> {
        let mask = self.table.len() - 1;
        let mut s = slot(cell, self.table.len());
        while self.table[s] != EMPTY {
            let id = self.table[s] as usize;
            let vertex = &self.vertices[id];
            if vertex.cell == cell && vertex.m.same(m, eps) {
                return Some(id);
            }
            s = (s + 1) & mask;
        }
        None
    }

    fn insert(&mut self, id: usize) {
        let mask = self.table.len() - 1;
        let mut s = slot(self.vertices[id].cell, self.table.len());
        while self.table[s] != EMPTY {
            s = (s + 1) & mask;
        }
        self.table[s] = id as u32;
    }

    pub fn elements(&self) -> impl Iterator<Item = M> + '_ {
        self.vertices.iter().map(|v| v.m)
    }
}
