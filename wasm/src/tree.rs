//! Breadth-first search of the Cayley graph.
//!
//! The search takes a while for a large graph. But if the generators only change a little, so
//! does the graph: its vertices are mostly the same words. So a finished one can be moved to
//! fit new generators, which is much quicker than searching again.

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
    /// Longest edge reaching this vertex, or about how long they are nearby if that is longer.
    size: f64,
    cell: u32,
    /// Generator that first reached this vertex, and the vertex it was reached from.
    gen: u8,
    parent: u32,
}

/// Kept across builds so its memory is reused.
#[derive(Default)]
pub struct Tree {
    pub gens: Vec<Generator>,
    vertices: Vec<Vertex>,
    /// Open-addressing hash table of vertex ids, keyed by cell.
    table: Vec<u32>,
    /// Per vertex: hyperboloid v (t follows from it), and its marks; see `mark`.
    pub gpu_vertices: Vec<[f32; 4]>,
    /// Per edge: start vertex, and end vertex with the generator in the top 4 bits.
    pub gpu_edges: Vec<[u32; 2]>,
    /// The edges to vertices that were already found. There is one for each relation, so they
    /// may not fit once the generators change.
    closing: Vec<u32>,
    /// The ones among them that don't fit since the tree was moved, and the edges without them.
    broken: Vec<u32>,
    fitting: Vec<[u32; 2]>,
    /// Whether the search stopped early because it hit the vertex limit.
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
    /// Finds the elements within `depth` generators of the identity. Elements
    /// whose edges are all shorter than `min_size` in the ball are not expanded,
    /// unless that is only because their generators hardly move anything.
    pub fn build(&mut self, input: &[M], depth: u32, min_size: f64, max_vertices: usize) {
        self.search(input, depth, min_size, max_vertices);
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
                let mut at = 0;
                while let Some(next) = self.find_element(&self.vertices[at].m.mul(&step)).filter(|&v| marks[v] >> k & 1 == 0) {
                    marks[next] |= 1 << k;
                    at = next;
                }
            }
        }
        for (vertex, mark) in self.gpu_vertices.iter_mut().zip(marks) {
            vertex[3] = mark as f32;
        }
    }

    fn search(&mut self, input: &[M], depth: u32, min_size: f64, max_vertices: usize) {
        self.gens = symmetric_generators(input);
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

        // How much shorter an edge can be than those before it, past each generator.
        let shorter: Vec<f64> = self.gens.iter().map(|g| (-g.length).exp()).collect();

        self.find_or_add(M::ID);
        self.vertices[0].size = 1.0;

        // Ids are assigned in discovery order, so each level is a range of ids.
        let mut level_start = 0;
        for _ in 0..depth {
            let level_end = self.vertices.len();
            for v in level_start..level_end {
                let Vertex { m, ball, size, gen, .. } = self.vertices[v];
                if size < min_size {
                    continue;
                }
                if self.vertices.len() + self.gens.len() > max_vertices {
                    self.truncated = true;
                    return;
                }
                for gi in 0..self.gens.len() {
                    // Stepping back to the parent would find it already expanded.
                    if gen != NO_GEN && self.gens[gen as usize].inverse == gi as u8 {
                        continue;
                    }
                    let n = self.vertices.len();
                    let w = self.find_or_add(m.mul(&self.gens[gi].m));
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
                    if w == n {
                        vertex.gen = gi as u8;
                        vertex.parent = v as u32;
                    } else {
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

    /// Moves the tree that was built to fit other matrices, keeping the words of its vertices.
    /// Edges are left out if they no longer join the vertices that they should. Returns
    /// whether different edges are left out than before, or None if the matrices don't
    /// correspond to the generators of the tree. It isn't changed then.
    ///
    /// This doesn't look for new vertices, or new relations.
    pub fn move_to(&mut self, input: &[M]) -> Option<bool> {
        let gens = symmetric_generators(input);
        let kind = |g: &Generator| (g.label, g.inverse);
        if self.vertices.is_empty() || !gens.iter().map(kind).eq(self.gens.iter().map(kind)) {
            return None;
        }
        self.gens = gens;
        // Parents come first.
        for i in 1..self.vertices.len() {
            let Vertex { gen, parent, .. } = self.vertices[i];
            let m = self.vertices[parent as usize].m.mul(&self.gens[gen as usize].m);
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

    fn find_or_add(&mut self, m: M) -> usize {
        let (t, v) = m.orbit_point();
        let ball = scale(v, 1.0 / (t + 1.0));
        if let Some(id) = self.find_at(&m, t, ball) {
            return id;
        }
        let id = self.vertices.len();
        let [x, y, z] = ball.map(|x| (x / CELL_SIZE + CELL_OFFSET).round() as i32);
        let cell = hash_cell(x, y, z);
        self.vertices.push(Vertex { m, ball, size: 0.0, cell, gen: NO_GEN, parent: 0 });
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
}

impl Tree {
    pub fn elements(&self) -> impl Iterator<Item = M> + '_ {
        self.vertices.iter().map(|v| v.m)
    }
}
