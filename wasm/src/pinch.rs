//! Pinches the tubes of a quotient down to cusps.
//!
//! A tube is around a short loop, which is a loxodromic element g up to conjugacy. If its complex length
//! goes to 0, g becomes parabolic, and the tube a cusp. That is when the trace of g goes to 2 or -2. For
//! that to happen to several at once without anything else going wrong, they have to be disjoint simple curves
//! on the boundary of the quotient. That is hard to tell from the words, so instead sets of them are tried,
//! shortest first, until the group still has a domain on the way there, and that many more cusps at the end.
//!
//! The best is to have as many loops as there are numbers to choose the group with. With fewer, the rest of the
//! group can move, and it often stops being discrete.
//!
//! A path of groups is a path of the entries of the generators. It has to keep the determinants, the
//! relations, and the traces of the cusps there are already, and to change the traces of the loops as above.
//! Those are polynomials in the entries, and out of everything that fits them it moves the entries the least.

use crate::domain::*;
use crate::math::*;
use crate::word::Word;
use std::{collections::HashSet, f64::consts::PI};

/// How many groups there are on a path, after the first. There is no way to fill in between them, as a cusp
/// would open up.
pub const STEPS: usize = 480;
/// The same when only looking for where it ends.
const ROUGH_STEPS: usize = 48;
/// Which of those to check.
const CHECKS: [usize; 5] = [12, 24, 33, 39, 44];
/// How much of its length a loop has at the last step before the end. With a little less, rounding errors can
/// get in the way of finding the domain.
const LEAST: f64 = 0.004;
/// How far to turn a loop on the way. If the group preserves a plane, its loops can't be pinched without leaving
/// that, to either side.
const BEND: f64 = 0.4;
/// How many loops to choose from, and the most sets of them to try of each size.
const MAX_LOOPS: usize = 10;
const MAX_SETS: usize = 20;
/// The most elements to look for loops in, for each number of faces they go through.
const MAX_ELEMENTS: usize = 600;
const MAX_FACES: usize = 4;
/// The most letters in a loop.
const MAX_LETTERS: usize = 400;

fn norm(z: C) -> f64 {
    z.re.hypot(z.im)
}

/// Half the complex length of an element with this trace, which is 2 cosh of it. The real part isn't negative.
fn half_length(trace: C) -> C {
    let (z, one) = (trace.scale(0.5), c(1.0, 0.0));
    let e = z + (z - one).sqrt() * (z + one).sqrt();
    let l = c(norm(e).ln(), e.im.atan2(e.re));
    if l.re < 0.0 { -l } else { l }
}

fn trace_of(half: C) -> C {
    c(half.re.cosh() * half.im.cos(), half.re.sinh() * half.im.sin()).scale(2.0)
}

#[derive(Clone, Copy)]
enum Part {
    Trace,
    Entry(usize, usize),
}

/// That part of the product of a word has to have some value.
#[derive(Clone)]
struct Equation {
    word: Vec<u8>,
    part: Part,
}

/// The value of something, then how it changes with each entry of the generators.
type Row = (C, Vec<C>);

const ZERO: C = c(0.0, 0.0);

/// The matrix of each letter. These are linear in the entries, even for inverses.
fn letters(gens: &[M]) -> Vec<M> {
    gens.iter().flat_map(|g| [*g, g.inv()]).collect()
}

fn product(letters: &[M], word: &[u8]) -> M {
    word.iter().fold(M::ID, |m, &x| m.mul(&letters[x as usize]))
}

impl Equation {
    fn row(&self, gens: &[M]) -> Row {
        let letters = letters(gens);
        let mut after = vec![M::ID; self.word.len() + 1];
        for (i, &x) in self.word.iter().enumerate().rev() {
            after[i] = letters[x as usize].mul(&after[i + 1]);
        }
        let value = match self.part {
            Part::Trace => after[0].trace(),
            Part::Entry(i, j) => after[0].0[2 * i + j],
        };
        let mut out = vec![ZERO; 4 * gens.len()];
        let mut before = M::ID;
        for (k, &x) in self.word.iter().enumerate() {
            // If this letter changes by dg, the value does by tr(dg m).
            let m = match self.part {
                Part::Trace => after[k + 1].mul(&before).0,
                Part::Entry(i, j) => {
                    let (row, column) = (&before.0[2 * i..], [after[k + 1].0[j], after[k + 1].0[2 + j]]);
                    [column[0] * row[0], column[0] * row[1], column[1] * row[0], column[1] * row[1]]
                }
            };
            let change = if x % 2 == 0 { [m[0], m[2], m[1], m[3]] } else { [m[3], -m[2], -m[1], m[0]] };
            for (i, z) in change.into_iter().enumerate() {
                let at = 4 * (x as usize / 2) + i;
                out[at] = out[at] + z;
            }
            before = before.mul(&letters[x as usize]);
        }
        (value, out)
    }
}

fn det_row(gens: &[M], k: usize) -> Row {
    let mut out = vec![ZERO; 4 * gens.len()];
    let [a, b, c, d] = gens[k].0;
    out[4 * k..4 * k + 4].copy_from_slice(&[d, -c, -b, a]);
    (gens[k].det(), out)
}

/// Rows at right angles to each other, with each of the ones given in terms of them.
#[derive(Default)]
struct Basis {
    rows: Vec<Vec<C>>,
    /// What is wanted for each of those.
    want: Vec<C>,
}

impl Basis {
    /// Adds a row and how much its value should change. False if it depends on the others.
    fn add(&mut self, row: &[C], change: C) -> bool {
        let size = |v: &[C]| v.iter().map(|z| z.norm_sq()).sum::<f64>().sqrt();
        let (mut v, mut want) = (row.to_vec(), change);
        // Twice, as the first time leaves rounding errors.
        for _ in 0..2 {
            for (q, &w) in self.rows.iter().zip(&self.want) {
                let along = v.iter().zip(q).fold(ZERO, |s, (&a, &b)| s + a * b.conj());
                v.iter_mut().zip(q).for_each(|(a, &b)| *a = *a - along * b);
                want = want - along * w;
            }
        }
        let left = size(&v);
        // Rows of 0 have rounding errors too.
        if !(left > 1e-7 * size(row).max(1.0)) {
            return false;
        }
        self.rows.push(v.into_iter().map(|z| z.scale(1.0 / left)).collect());
        self.want.push(want.scale(1.0 / left));
        true
    }

    /// The smallest change that does all of it.
    fn change(&self) -> Vec<C> {
        let mut out = vec![ZERO; self.rows[0].len()];
        for (q, &w) in self.rows.iter().zip(&self.want) {
            out.iter_mut().zip(q).for_each(|(a, &b)| *a = *a + w * b.conj());
        }
        out
    }
}

/// Moves the generators as little as possible so that their determinants are 1 and the equations have these values.
fn solve(gens: &[M], equations: &[Equation], values: &[C]) -> Option<Vec<M>> {
    let mut out = gens.to_vec();
    let mut last = f64::INFINITY;
    for _ in 0..30 {
        let mut basis = Basis::default();
        for k in 0..out.len() {
            let (value, row) = det_row(&out, k);
            basis.add(&row, c(1.0, 0.0) - value);
        }
        for (e, &want) in equations.iter().zip(values) {
            let (value, row) = e.row(&out);
            if !basis.add(&row, want - value) {
                return None;
            }
        }
        let change = basis.change();
        let size = change.iter().map(|z| z.norm_sq()).sum::<f64>().sqrt();
        for (i, &z) in change.iter().enumerate() {
            out[i / 4].0[i % 4] = out[i / 4].0[i % 4] + z;
        }
        // It gets about twice as many digits each time, until there is only rounding error.
        if !(size < 10.0) {
            return None;
        }
        if size < 1e-15 || (size < 1e-9 && size > 0.1 * last) {
            return Some(out);
        }
        last = size;
    }
    None
}

/// A loop to pinch, and what half its length goes to, which is 0 or half a turn.
#[derive(Clone)]
struct Loop {
    word: Vec<u8>,
    from: C,
    to: C,
    /// How far it turns on the way that it wouldn't have to.
    bend: f64,
}

impl Loop {
    /// Half the length, when this much is left of the way. The turn goes away faster, as a short loop that
    /// turns by a lot more than its length has a domain with very many faces.
    fn at(&self, left: f64) -> C {
        let turn = self.to.im + (self.from.im - self.to.im) * left * left + self.bend * 6.75 * left * left * (1.0 - left);
        c(self.from.re * left, turn)
    }
}

/// What stays the same on the way.
struct Kept {
    equations: Vec<Equation>,
    values: Vec<C>,
}

impl Kept {
    fn new(domain: &Domain, gens: &[M]) -> Kept {
        let mut kept = Kept { equations: vec![], values: vec![] };
        let mut basis = Basis::default();
        for k in 0..gens.len() {
            basis.add(&det_row(gens, k).1, ZERO);
        }
        let mut relations = relations(&domain.poly, &domain.active);
        // A generator that is the identity or the same as an earlier one isn't used in the words.
        for (k, g) in gens.iter().enumerate() {
            let x = 2 * k as u8;
            if g.is_identity(1e-9) {
                relations.push(vec![x]);
            }
            for (j, h) in gens[..k].iter().enumerate() {
                if g.same(h, 1e-9) {
                    relations.push(vec![x, 2 * j as u8 + 1]);
                } else if g.same(&h.inv(), 1e-9) {
                    relations.push(vec![x, 2 * j as u8]);
                }
            }
        }
        relations.sort_by_key(|w| w.len());
        let parabolics = cusp_words(domain).into_iter().map(|w| (w, Part::Trace));
        let relations = relations.into_iter().flat_map(|w| [(0, 0), (0, 1), (1, 0), (1, 1)].map(|(i, j)| (w.clone(), Part::Entry(i, j))));
        for (word, part) in relations.chain(parabolics) {
            let equation = Equation { word, part };
            // Most of these follow from the others.
            let (value, row) = equation.row(gens);
            if basis.add(&row, ZERO) {
                kept.equations.push(equation);
                kept.values.push(c(value.re.round(), 0.0));
            }
        }
        kept
    }

    /// The groups on the way to pinching these, with this many steps.
    fn path(&self, gens: &[M], loops: &[Loop], steps: usize) -> Option<Vec<Vec<M>>> {
        let equations: Vec<Equation> =
            self.equations.iter().cloned().chain(loops.iter().map(|l| Equation { word: l.word.clone(), part: Part::Trace })).collect();
        let mut out = vec![gens.to_vec()];
        for i in 1..=steps {
            let t = i as f64 / steps as f64;
            // This slows down towards the end, as a tube only gets much thinner when its length is multiplied
            // by something small.
            let left = if i == steps { 0.0 } else { LEAST + (1.0 - LEAST) * (1.0 - t) * (1.0 - t) * (1.0 + 2.0 * t) };
            let lengths = loops.iter().map(|l| trace_of(l.at(left)));
            let values: Vec<C> = self.values.iter().copied().chain(lengths).collect();
            out.push(solve(out.last()?, &equations, &values)?);
        }
        Some(out)
    }
}

/// Every relation between the words of the faces follows from these.
fn relations(poly: &Polyhedron, active: &[Element]) -> Vec<Vec<u8>> {
    let words = poly.edge_words(active).into_iter();
    let turns = active.iter().filter(|e| e.m.mul(&e.m).is_identity(1e-6)).map(|e| e.word.concat(&e.word));
    // In a free group they all cancel.
    words.chain(turns).map(|w| w.start().to_vec()).filter(|w| !w.is_empty() && w.len() <= MAX_LETTERS).collect()
}

/// For each cusp up to conjugacy, what fixes it.
fn cusps(domain: &Domain) -> Vec<Vec<Vec<u8>>> {
    let mut seen: Vec<V3> = vec![];
    let mut out = vec![];
    for p in domain.poly.ideal_points(1e-7) {
        if seen.iter().any(|&q| dot(sub(p, q), sub(p, q)) < 1e-10) {
            continue;
        }
        let cycle = Cycle::new(p, &domain.active, 400);
        seen.extend(&cycle.points);
        let words: Vec<Vec<u8>> = cycle.loops.iter().filter(|l| l.0.disc().norm_sq() < 1e-10).map(|l| l.1.start().to_vec()).collect();
        if !words.is_empty() {
            out.push(words);
        }
    }
    out
}

fn cusp_words(domain: &Domain) -> Vec<Vec<u8>> {
    cusps(domain).into_iter().flatten().filter(|w| w.len() <= MAX_LETTERS).collect()
}

/// The word without what cancels when it is conjugated, starting from wherever makes it or its inverse
/// come first. None if it is a power of another.
fn loop_word(word: &[u8]) -> Option<Vec<u8>> {
    let mut w = word;
    while w.len() > 1 && w[0] == w[w.len() - 1] ^ 1 {
        w = &w[1..w.len() - 1];
    }
    let n = w.len();
    if n == 0 || (1..n).any(|k| n % k == 0 && (0..n).all(|i| w[i] == w[(i + k) % n])) {
        return None;
    }
    let inverse: Vec<u8> = w.iter().rev().map(|x| x ^ 1).collect();
    let turned = |w: &[u8]| (0..n).map(|k| [&w[k..], &w[..k]].concat()).min().unwrap();
    Some(turned(w).min(turned(&inverse)))
}

/// The conjugates of an element whose axis goes through the domain, by following that around the quotient.
fn conjugates(m: &M, faces: &[Element]) -> Vec<M> {
    let mut m = *m;
    let mut out: Vec<M> = vec![];
    let through = |m: &M, e: &Element| e.m.inv().mul(m).mul(&e.m);
    // A point of it, first moved into the domain.
    let [p, q] = m.fixed_points().map(to_sphere);
    let mut x = lerp(p, q, 0.5);
    for _ in 0..1000 {
        let Some(e) = faces.iter().max_by(|e, f| (dot(e.n, x) - e.off).total_cmp(&(dot(f.n, x) - f.off))) else { break };
        if dot(e.n, x) - e.off < 1e-9 {
            break;
        }
        (m, x) = (through(&m, e), act_klein(&e.m.inv(), x));
    }
    while out.len() < 100 && !out.first().is_some_and(|first| first.same(&m, 1e-6)) {
        out.push(m);
        let [_, q] = m.fixed_points().map(to_sphere);
        // The face it leaves through on the way to that end.
        let exits = faces.iter().filter(|e| dot(e.n, q) > e.off).map(|e| {
            let (from, to) = (dot(e.n, x) - e.off, dot(e.n, q) - e.off);
            ((-from / (to - from)).max(0.0), e)
        });
        let Some((t, e)) = exits.min_by(|a, b| a.0.total_cmp(&b.0)) else { break };
        (m, x) = (through(&m, e), act_klein(&e.m.inv(), lerp(x, q, t)));
    }
    out
}

/// The shortest loops in the quotient, in order.
fn short_loops(domain: &Domain, gens: &[M]) -> Vec<Loop> {
    let mut seen: HashSet<Vec<u8>> = HashSet::new();
    let mut words: HashSet<Vec<u8>> = HashSet::new();
    let mut loops: Vec<(Loop, M)> = vec![];
    let letters = letters(gens);
    let mut last = vec![(M::ID, Word::default())];
    for _ in 0..MAX_FACES {
        let mut next = vec![];
        for (m, w) in &last {
            for e in &domain.active {
                let word = w.concat(&e.word);
                if word.len() > 0 && word.len() <= MAX_LETTERS && seen.insert(word.start().to_vec()) {
                    next.push((m.mul(&e.m), word));
                }
            }
        }
        next.sort_by(|a, b| a.0.size().total_cmp(&b.0.size()));
        next.truncate(MAX_ELEMENTS);
        for (m, w) in &next {
            let Some(word) = loop_word(w.start()) else { continue };
            let from = half_length(product(&letters, &word).trace());
            if from.re > 1e-6 && words.insert(word.clone()) {
                loops.push((Loop { word, from, to: ZERO, bend: 0.0 }, *m));
            }
        }
        last = next;
    }
    // The words are only to have the same order every time.
    let order = |l: &Loop| ((l.from.re * 1e6).round(), l.word.len());
    loops.sort_by(|(a, _), (b, _)| order(a).partial_cmp(&order(b)).unwrap().then_with(|| a.word.cmp(&b.word)));
    // If there are relations, many words can be for the same loop.
    let mut out: Vec<Loop> = vec![];
    let mut found: Vec<M> = vec![];
    for (l, m) in loops {
        if out.len() == MAX_LOOPS {
            break;
        }
        let all = conjugates(&m, &domain.active);
        if !all.iter().any(|m| found.iter().any(|f| f.same(m, 1e-6) || f.same(&m.inv(), 1e-6))) {
            found.extend(all);
            out.push(l);
        }
    }
    out
}

/// Every way to pick this many of the first few numbers.
fn subsets(from: usize, below: usize, count: usize) -> Vec<Vec<usize>> {
    if count == 0 {
        return vec![vec![]];
    }
    (from..below).flat_map(|i| subsets(i + 1, below, count - 1).into_iter().map(move |rest| [vec![i], rest].concat())).collect()
}

/// The groups on the way from this one to where as many of its tubes as possible are cusps, or none if there is
/// nothing to pinch. Those start with the ones given, even if they don't have determinant 1.
pub fn pinch(input: &[M]) -> Vec<Vec<M>> {
    let Some(gens) = input.iter().map(M::normalized).collect::<Option<Vec<M>>>() else { return vec![] };
    let tidy = |x: f64| if x.abs() < 1e-14 { 0.0 } else { x };
    let mut path = find_path(&gens);
    for step in &mut path {
        for ((m, g), old) in step.iter_mut().zip(&gens).zip(input) {
            let scale = if g.0 == old.0 { c(1.0, 0.0) } else { old.det().sqrt() };
            m.0 = m.0.map(|z| z * scale).map(|z| c(tidy(z.re), tidy(z.im)));
        }
    }
    if let Some(first) = path.first_mut() {
        *first = input.to_vec();
    }
    path
}

fn find_path(gens: &[M]) -> Vec<Vec<M>> {
    let domain = Domain::search(gens);
    if !domain.complete || domain.full {
        return vec![];
    }
    let is_elementary = |d: &Domain| d.class.as_ref().is_some_and(|c| c.name == "Elementary");
    let elementary = is_elementary(&domain);
    let kept = Kept::new(&domain, gens);
    let before = cusps(&domain).len();
    // How many numbers there are to choose the group with, apart from changing coordinates. That is how many
    // tubes there can be. If there are fewer loops than that, the rest of the group isn't held in place.
    let free = if elementary { 1 } else { (3 * gens.len()).saturating_sub(kept.equations.len() + 3) };
    let all = short_loops(&domain, gens);
    for count in (1..=free.min(all.len())).rev() {
        let mut sets = subsets(0, all.len(), count);
        // Rounded, so that those with the same length stay in the same order every time.
        sets.sort_by_key(|set| (set.iter().map(|&i| all[i].from.re).sum::<f64>() * 1e6).round() as i64);
        for set in sets.into_iter().take(MAX_SETS) {
            for turns in 0..1 << count {
                // Each doesn't turn by more than it has to, but if that is about half a turn, it could be either way.
                let mut loops: Vec<Loop> = set.iter().map(|&i| all[i].clone()).collect();
                let mut fits = true;
                for (i, l) in loops.iter_mut().enumerate() {
                    let away = l.from.im.abs() - 0.5 * PI;
                    let far = (away > 1e-9) != (turns >> i & 1 == 1);
                    l.to = if far { c(0.0, PI.copysign(l.from.im)) } else { ZERO };
                    fits &= turns >> i & 1 == 0 || away.abs() < 0.5;
                }
                if !fits {
                    continue;
                }
                for bend in [0.0, BEND, -BEND] {
                    loops[0].bend = bend;
                    let Some(path) = kept.path(gens, &loops, ROUGH_STEPS) else { continue };
                    let last = Domain::search(&path[ROUGH_STEPS]);
                    let found = last.complete
                        && !last.full
                        && is_elementary(&last) == elementary
                        && (elementary || cusps(&last).len() == before + count)
                        && CHECKS.iter().all(|&i| Domain::search(&path[i]).complete);
                    if found {
                        return kept.path(gens, &loops, STEPS).unwrap_or_default();
                    }
                }
            }
        }
    }
    vec![]
}
