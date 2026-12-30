//! The parts of the visualiser that need double precision or serial search. The
//! interface is plain numbers and pointers, so no binding generator is needed;
//! src/lib/core/core.ts is the other side of it.
//!
//! Usage: write matrices to `input_ptr` as (re, im) pairs, row by row, call a
//! build function, then read its results through the pointer functions. Results
//! are valid until the next build.

pub mod classify;
pub mod discrete;
pub mod domain;
pub mod guess;
pub mod math;
pub mod openings;
pub mod tree;
pub mod walk;
pub mod word;

use discrete::Proof;
use domain::Domain;
use guess::Guess;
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
    /// A line with the rough type of the group, then a line with the label and value of
    /// each detail, with a tab between. Empty if the type isn't known.
    class: String,
}

impl State {
    fn list_generators(&mut self) {
        self.generators = self.tree.gens.iter().map(|g| [g.label as f32, g.length as f32]).collect();
    }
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
    edges_ptr: *const [u32; 2] = |s| s.tree.edges().as_ptr();
    edge_count: usize = |s| s.tree.edges().len();
    generators_ptr: *const [f32; 2] = |s| s.generators.as_ptr();
    generator_count: usize = |s| s.generators.len();
    tree_truncated: bool = |s| s.tree.truncated;

    steps_ptr: *const domain::Step = |s| s.domain.steps.as_ptr();
    step_count: usize = |s| s.domain.steps.len();
    face_count: usize = |s| s.domain.face_count;
    words_ptr: *const u32 = |s| s.domain.words.as_ptr();
    word_count: usize = |s| s.domain.words.len();
    cancellations_ptr: *const u32 = |s| s.domain.cancellations.as_ptr();
    cancellation_count: usize = |s| s.domain.cancellations.len();
    grid_ptr: *const u32 = |s| s.domain.grid.as_ptr();
    grid_count: usize = |s| s.domain.grid.len();
    points_ptr: *const [f32; 4] = |s| s.domain.points.as_ptr();
    point_count: usize = |s| s.domain.points.len();
    letters_ptr: *const walk::Letter = |s| s.domain.letters.as_ptr();
    letter_count: usize = |s| s.domain.letters.len();
    outline_ptr: *const domain::Rim = |s| s.domain.outline.as_ptr();
    outline_count: usize = |s| s.domain.outline.len();
    openings_ptr: *const openings::Opening = |s| s.domain.openings.as_ptr();
    opening_count: usize = |s| s.domain.openings.len();
    cuts_ptr: *const [f32; 4] = |s| s.domain.cuts.as_ptr();
    cut_count: usize = |s| s.domain.cuts.len();
    elements_ptr: *const [f64; 8] = |s| s.domain.elements.as_ptr();
    base_ptr: *const f32 = |s| s.domain.base.as_ptr();
    domain_complete: bool = |s| s.domain.complete;
    // 0 if there is none.
    indiscrete_proof: u32 = |s| match s.domain.proof {
        None => 0,
        Some(Proof::Jorgensen) => 1,
        Some(Proof::Rotation) => 2,
        Some(Proof::Translations) => 3,
        Some(Proof::FixedPoint) => 4,
    };
    // 0 if there is none.
    group_guess: u32 = |s| match s.domain.guess {
        None => 0,
        Some(Guess::GeometricallyFinite) => 1,
        Some(Guess::SinglyDegenerate) => 2,
        Some(Guess::DoublyDegenerate) => 3,
        Some(Guess::FullLimitSet) => 4,
        Some(Guess::PartLimitSet) => 5,
        Some(Guess::GeometricallyInfinite) => 6,
        Some(Guess::OneDegenerateEnd) => 7,
    };
    class_ptr: *const u8 = |s| s.class.as_ptr();
    class_len: usize = |s| s.class.len();
    domain_imprecise: bool = |s| s.domain.imprecise;
    limit_set_full: bool = |s| s.domain.full;
}

#[no_mangle]
pub extern "C" fn build_tree(count: usize, depth: u32, min_size: f64, max_vertices: usize) {
    with(|s| {
        let input = matrices(s, count);
        s.tree.build(&input, depth, min_size, max_vertices);
        s.list_generators();
    })
}

/// Moves the last tree built to fit other matrices. Returns 0 if that isn't possible, or 1, or
/// 2 if its edges have changed too.
#[no_mangle]
pub extern "C" fn move_tree(count: usize) -> u32 {
    with(|s| {
        let input = matrices(s, count);
        let Some(changed) = s.tree.move_to(&input) else { return 0 };
        s.list_generators();
        if changed { 2 } else { 1 }
    })
}

#[no_mangle]
pub extern "C" fn build_domain(count: usize) {
    with(|s| {
        s.domain = Domain::build(&matrices(s, count));
        s.class = s.domain.class.as_ref().map_or(String::new(), |class| {
            let details: Vec<String> = class.details.iter().map(|(label, value)| format!("\n{label}\t{value}")).collect();
            class.name.to_string() + &details.concat()
        });
    })
}
