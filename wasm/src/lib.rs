//! The parts of the visualiser that need double precision or serial search. The
//! interface is plain numbers and pointers, so no binding generator is needed;
//! src/lib/core/core.ts is the other side of it.
//!
//! Usage: write matrices to `input_ptr` as (re, im) pairs, row by row, call a
//! build function, then read its results from `part_ptr` and `part_len`. They are
//! valid until the next build.

pub mod actions;
pub mod classify;
pub mod cusps;
pub mod discrete;
pub mod domain;
pub mod drop;
pub mod faces;
pub mod frames;
pub mod guess;
pub mod hyperboloid;
pub mod inside;
pub mod math;
pub mod openings;
pub mod pinch;
pub mod ruler;
pub mod signs;
pub mod simplify;
pub mod sky;
pub mod tree;
pub mod walk;
pub mod word;

use actions::Action;
use domain::Domain;
use drop::{land, Crossing};
use frames::{Rows, Scene};
use inside::Inside;
use math::{c, M};
use std::cell::RefCell;
use tree::{Tree, DEPTH};

const MAX_INPUT: usize = 2;
/// What each word ends with, in a list of them.
const WORD_END: u8 = 255;

#[derive(Default)]
struct State {
    input: [f64; 8 * MAX_INPUT],
    tree: Tree,
    /// The words of the faces to use for the next tree.
    known_faces: Vec<u8>,
    /// [label, length] per generator.
    generators: Vec<[f32; 2]>,
    domain: Domain,
    /// What the domain is for.
    domain_input: Vec<f64>,
    /// The normal, element and color of each face, then the number of its word, that of its pair or -1, and
    /// whether it is the first of the pair.
    faces: Vec<[f64; 18]>,
    /// The words of its faces, for finding the tree.
    face_words: Vec<u8>,
    /// Empty unless it was asked for.
    inside: Inside,
    camera: Camera,
    /// A line with the rough type of the group, then a line with the label and value of
    /// each detail, with a tab between. Empty if the type isn't known.
    class: String,
    /// The groups on the way through an action, as the numbers of each in the order of the input.
    path: Vec<f64>,
}

/// What can be seen from inside the quotient, for each picture. This is used on the main thread, with the scene
/// that `Inside` has on another one.
#[derive(Default)]
struct Camera {
    input: Vec<f64>,
    scene: Option<Scene>,
    place: [f32; 8],
    rows: Rows,
    ranges: Vec<u32>,
    start: usize,
    lists: Vec<u32>,
}

/// Where some data is, and its size in bytes.
fn bytes<T>(data: &[T]) -> (*const u8, usize) {
    (data.as_ptr().cast(), std::mem::size_of_val(data))
}

/// A part of the results: where it is, and its size in bytes. Matches PARTS in src/lib/core/wasm.ts.
fn part(s: &State, group: usize, i: usize) -> (*const u8, usize) {
    let State { tree, domain, inside, camera, .. } = s;
    match group {
        0 => [bytes(&tree.gpu_vertices), bytes(tree.edges()), bytes(&s.generators)][i],
        1 => [
            bytes(&domain.steps),
            bytes(&domain.words),
            bytes(&domain.cancellations),
            bytes(&domain.grid),
            bytes(&domain.points),
            bytes(&domain.letters),
            bytes(&domain.outline),
            bytes(&domain.openings),
            bytes(&domain.cuts),
            bytes(&s.faces),
            bytes(s.class.as_bytes()),
            bytes(&domain.base),
            bytes(&s.face_words),
        ][i],
        2 => [
            bytes(&inside.frames),
            bytes(&inside.pieces),
            bytes(&inside.neighbors),
            bytes(&inside.exits),
            bytes(&inside.steps),
            bytes(&inside.nearby),
            bytes(&inside.sky),
            bytes(&inside.ruler),
            bytes(&inside.signs),
            bytes(&inside.walls),
            bytes(&inside.scene),
            bytes(&inside.other),
        ][i],
        3 => bytes(&s.path),
        _ => [
            bytes(&camera.place),
            bytes(&camera.rows.exits),
            bytes(&camera.rows.steps),
            bytes(&camera.ranges),
            bytes(&camera.lists),
        ][i],
    }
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
    tree_truncated: bool = |s| s.tree.truncated;
    face_count: usize = |s| s.domain.face_count;
    domain_complete: bool = |s| s.domain.complete;
    domain_imprecise: bool = |s| s.domain.imprecise;
    limit_set_full: bool = |s| s.domain.full;
    // The number of the proof or guess, from 1, or 0 if there is none.
    indiscrete_proof: u32 = |s| s.domain.proof.map_or(0, |proof| proof as u32 + 1);
    group_guess: u32 = |s| s.domain.guess.map_or(0, |guess| guess as u32 + 1);
}

/// A part of the results, by its place in `part`.
#[no_mangle]
pub extern "C" fn part_ptr(group: usize, i: usize) -> *const u8 {
    with(|s| part(s, group, i).0)
}
#[no_mangle]
pub extern "C" fn part_len(group: usize, i: usize) -> usize {
    with(|s| part(s, group, i).1)
}

/// Makes room for the words of the domain's faces, which build_tree uses. They are given as in `face_words`.
#[no_mangle]
pub extern "C" fn faces_input(len: usize) -> *mut u8 {
    with(|s| {
        s.known_faces.resize(len, 0);
        s.known_faces.as_mut_ptr()
    })
}

/// If the group isn't `discrete`, it only follows words. It can find that out itself too.
#[no_mangle]
pub extern "C" fn build_tree(count: usize, discrete: bool, min_size: f64, max_vertices: usize) {
    with(|s| {
        let input = matrices(s, count);
        let known = |word: &&[u8]| !word.is_empty() && word.iter().all(|&x| (x as usize) < 2 * count);
        let faces: Vec<Vec<u8>> = s.known_faces.split(|&x| x == WORD_END).filter(known).map(<[u8]>::to_vec).collect();
        if discrete {
            s.tree.build(&input, &faces, min_size, max_vertices);
        } else {
            s.tree.build_by_words(&input, DEPTH, min_size, max_vertices);
        }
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

/// Finds the domain, and also what is needed to draw the quotient from inside, if `inside`. If the matrices are
/// the same as last time, so is the domain.
#[no_mangle]
pub extern "C" fn build_domain(count: usize, inside: bool) {
    with(|s| {
        let input = matrices(s, count);
        if s.domain_input != s.input[..8 * count] {
            s.domain_input = s.input[..8 * count].to_vec();
            s.domain = Domain::build(&input);
            s.class = s.domain.class.as_ref().map_or(String::new(), |class| {
                let details: Vec<String> = class.details.iter().map(|(label, value)| format!("\n{label}\t{value}")).collect();
                class.name.to_string() + &details.concat()
            });
            let pack = |f: &faces::Face| {
                let mut out = [0.0; 18];
                out[..4].copy_from_slice(&f.normal);
                out[4..12].copy_from_slice(&hyperboloid::flat(&f.element));
                out[12..15].copy_from_slice(&f.color());
                out[15..].copy_from_slice(&[f.number as f64, f.pair.map_or(-1.0, |i| i as f64), f.first as u8 as f64]);
                out
            };
            s.faces = s.domain.faces.iter().map(pack).collect();
            s.face_words = s.domain.face_words().flat_map(|word| word.iter().copied().chain([WORD_END])).collect();
        }
        s.inside = if inside { Inside::build(&s.domain, &input) } else { Inside::default() };
    })
}

/// Finds the way through an action: 0 to pinch, 1 to simplify, or 2 to go to a geometrically infinite
/// group. The path is empty if there is nothing to do.
#[no_mangle]
pub extern "C" fn build_path(count: usize, action: usize) {
    with(|s| {
        let action = match action {
            0 => Action::Pinch,
            1 => Action::Simplify,
            _ => Action::Drop,
        };
        let path = actions::run(action, &matrices(s, count));
        s.path = path.iter().flatten().flat_map(|m| m.0).flat_map(|z| [z.re, z.im]).collect();
    })
}

/// Whether a Dirichlet domain is found for the group. This is quicker than `build_domain`. Singular matrices are
/// left out.
#[no_mangle]
pub extern "C" fn is_discrete(count: usize) -> bool {
    with(|s| {
        let input: Vec<M> = matrices(s, count).into_iter().filter(|m| m.normalized().is_some()).collect();
        Domain::finishes(&input)
    })
}

/// Looks for a geometrically infinite group while changing an entry in a line, from one that gives a discrete group
/// to one that doesn't. Returns 0 if there is nothing there, 1 if it is close to a new cusp, unless `any`, or 2 if
/// it found one, and then the path is only the entry.
#[no_mangle]
pub extern "C" fn cross_edge(count: usize, entry: usize, re: f64, im: f64, any: bool) -> u32 {
    with(|s| match land(&matrices(s, count), entry, c(re, im), any) {
        Crossing::Nothing => 0,
        Crossing::Cusp => 1,
        Crossing::Infinite(z) => {
            s.path = vec![z.re, z.im];
            2
        }
    })
}

/// Makes room for this many numbers of input for the camera.
#[no_mangle]
pub extern "C" fn camera_input(count: usize) -> *mut f64 {
    with(|s| {
        s.camera.input.resize(count, 0.0);
        s.camera.input.as_mut_ptr()
    })
}

/// Takes the scene from the input.
#[no_mangle]
pub extern "C" fn camera_load() {
    with(|s| s.camera.scene = Some(Scene::unpack(&s.camera.input)))
}

/// Moves the camera to the place in the input, as a real matrix, by columns. Returns where its lists go.
#[no_mangle]
pub extern "C" fn camera_move() -> usize {
    with(|s| {
        let camera = &mut s.camera;
        let Some(scene) = &camera.scene else { return 0 };
        let place = hyperboloid::from_lorentz(&std::array::from_fn(|i| std::array::from_fn(|j| camera.input[4 * i + j])));
        camera.place = domain::pack(&place);
        (camera.rows, camera.ranges, camera.start, camera.lists) = scene.camera(&place);
        camera.start
    })
}
