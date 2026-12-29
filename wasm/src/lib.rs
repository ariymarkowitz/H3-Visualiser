//! The parts of the visualiser that need double precision or serial search. The
//! interface is plain numbers and pointers, so no binding generator is needed;
//! src/lib/core/core.ts is the other side of it.
//!
//! Usage: write matrices to `input_ptr` as (re, im) pairs, row by row, call a
//! build function, then read its results through the pointer functions. Results
//! are valid until the next build.

pub mod discrete;
pub mod domain;
pub mod math;
pub mod tree;

use discrete::Proof;
use domain::Domain;
use math::M;
use std::cell::RefCell;
use tree::Tree;

const MAX_INPUT: usize = 2;

#[derive(Default)]
struct State {
    input: [f64; 8 * MAX_INPUT],
    tree: Tree,
    /// [label, length] per generator.
    generators: Vec<[f32; 2]>,
    domain: Domain,
}

thread_local! {
    static STATE: RefCell<State> = RefCell::default();
}

fn with<T>(f: impl FnOnce(&mut State) -> T) -> T {
    STATE.with(|s| f(&mut s.borrow_mut()))
}

fn matrices(s: &State, count: usize) -> Vec<M> {
    s.input.chunks(8).take(count).map(M::from_slice).collect()
}

macro_rules! getters {
    ($($name:ident: $t:ty = |$s:ident| $e:expr;)*) => {
        $(#[no_mangle] pub extern "C" fn $name() -> $t { with(|$s| $e) })*
    };
}

getters! {
    input_ptr: *mut f64 = |s| s.input.as_mut_ptr();

    vertices_ptr: *const [f32; 4] = |s| s.tree.gpu_vertices.as_ptr();
    vertex_count: usize = |s| s.tree.gpu_vertices.len();
    edges_ptr: *const [u32; 2] = |s| s.tree.gpu_edges.as_ptr();
    edge_count: usize = |s| s.tree.gpu_edges.len();
    generators_ptr: *const [f32; 2] = |s| s.generators.as_ptr();
    generator_count: usize = |s| s.generators.len();
    tree_truncated: bool = |s| s.tree.truncated;

    steps_ptr: *const domain::Step = |s| s.domain.steps.as_ptr();
    step_count: usize = |s| s.domain.steps.len();
    face_count: usize = |s| s.domain.face_count;
    points_ptr: *const [f32; 4] = |s| s.domain.points.as_ptr();
    point_count: usize = |s| s.domain.points.len();
    outline_ptr: *const domain::Rim = |s| s.domain.outline.as_ptr();
    outline_count: usize = |s| s.domain.outline.len();
    base_ptr: *const f32 = |s| s.domain.base.as_ptr();
    domain_complete: bool = |s| s.domain.complete;
    // 0 if there is none.
    indiscrete_proof: u32 = |s| match s.domain.proof {
        None => 0,
        Some(Proof::Jorgensen) => 1,
        Some(Proof::Rotation) => 2,
    };
    limit_set_full: bool = |s| s.domain.full;
}

#[no_mangle]
pub extern "C" fn build_tree(count: usize, depth: u32, min_size: f64, max_vertices: usize) {
    with(|s| {
        let input = matrices(s, count);
        s.tree.build(&input, depth, min_size, max_vertices);
        s.generators = s.tree.gens.iter().map(|g| [g.label as f32, g.length as f32]).collect();
    })
}

#[no_mangle]
pub extern "C" fn build_domain(count: usize) {
    with(|s| s.domain = Domain::build(&matrices(s, count)))
}
