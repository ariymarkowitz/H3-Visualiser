//! Checks on the app's example groups, whose limit sets are known.

use h3_core::{actions::{run, Action}, discrete::{find_proof_in_words, product, Proof, LONG}, domain::*, drop::{land, Crossing}, guess::{degenerate_ends, has_degenerate_end, Guess}, hyperboloid::{lorentz, space}, inside::{nearest_arc, Inside}, math::*, tree::Tree, walk::{limits, Limits}};
use std::{f64::consts::PI, time::Instant};

fn m(e: [(f64, f64); 4]) -> M {
    M(e.map(|(re, im)| c(re, im)))
}
fn r(x: f64) -> (f64, f64) {
    (x, 0.0)
}

fn schottky() -> [M; 2] {
    [m([r(1.6), r(1.95), r(0.8), r(1.6)]), m([(0., 1.6), r(-4.45), r(0.8), (0., 1.6)])]
}
fn sanov() -> [M; 2] {
    [m([r(1.), r(2.), r(0.), r(1.)]), m([r(1.), r(0.), r(2.), r(1.)])]
}
fn torus() -> [M; 2] {
    [m([r(1.), r(1.), r(1.), r(2.)]), m([r(1.), r(-1.), r(-1.), r(2.)])]
}
fn gasket() -> [M; 2] {
    [m([r(1.), r(0.), (0., -2.), r(1.)]), m([(1., -1.), r(1.), r(1.), (1., 1.)])]
}
fn figure_eight() -> [M; 2] {
    [m([r(1.), r(1.), r(0.), r(1.)]), m([r(1.), r(0.), (0.5, -(3f64.sqrt()) / 2.), r(1.)])]
}
fn parabolic() -> [M; 2] {
    [m([r(1.), r(1.), r(0.), r(1.)]), m([r(1.), (0., 1.), r(0.), r(1.)])]
}
/// PSL(2, ℤ): S fixes the origin, so this needs another base point.
fn modular() -> [M; 2] {
    [m([r(0.), r(-1.), r(1.), r(0.)]), m([r(1.), r(1.), r(0.), r(1.)])]
}
/// An element of order 3 and a parabolic, together generating a group of infinite
/// covolume.
fn torsion_and_cusp() -> [M; 2] {
    [m([r(0.), (0., 1.), (0., 1.), r(1.)]), m([r(1.), r(1.), r(0.), r(1.)])]
}
/// Rotation by a fraction of a turn, about an axis missing the origin.
fn rotations(turn: f64) -> [M; 2] {
    let a = PI * turn;
    let t = m([r(1.), r(0.5), r(0.), r(1.)]);
    let rot = m([(a.cos(), a.sin()), r(0.), r(0.), (a.cos(), -a.sin())]);
    let g = t.mul(&rot).mul(&t.inv());
    [g, g]
}

/// Grandma's recipe from Indra's Pearls: the punctured torus group with the given
/// traces, whose limit set is a fractal curve.
fn grandma(ta: C, tb: C) -> [M; 2] {
    let (two, i) = (c(2.0, 0.0), c(0.0, 1.0));
    let p = ta * tb;
    let tab = (p - (p * p - (ta * ta + tb * tb).scale(4.0)).sqrt()).scale(0.5);
    let z0 = ((tab - two) * tb).div(tb * tab - ta.scale(2.0) + (i * tab).scale(2.0));
    let a12 = (ta * tab - tb.scale(2.0) + i.scale(4.0)).div((tab.scale(2.0) + c(4.0, 0.0)) * z0);
    let a21 = ((ta * tab - tb.scale(2.0) - i.scale(4.0)) * z0).div(tab.scale(2.0) - c(4.0, 0.0));
    let h = tb.scale(0.5);
    [M([ta.scale(0.5), a12, a21, ta.scale(0.5)]), M([h - i, h, h, h + i])]
}

/// The shader's algorithm in the shader's precision. Returns the estimated
/// chordal distance from u to the limit set, and the number of steps.
fn limit_distance(d: &Domain, u: V3, eps: f32) -> (f64, usize) {
    let (distance, picks, _) = locate(d, u, eps);
    (distance, picks.len())
}

/// The estimated distance, the steps taken, and one over the derivative of their product.
fn locate(d: &Domain, u: V3, eps: f32) -> (f64, Vec<usize>, f32) {
    type C2 = [f32; 2];
    let mul = |a: C2, b: C2| -> C2 { [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]] };
    let add = |a: C2, b: C2| -> C2 { [a[0] + b[0], a[1] + b[1]] };
    let at = |m: &[f32], i: usize| -> C2 { [m[2 * i], m[2 * i + 1]] };
    let app = |m: &[f32], s: [C2; 2]| [add(mul(at(m, 0), s[0]), mul(at(m, 1), s[1])), add(mul(at(m, 2), s[0]), mul(at(m, 3), s[1]))];
    let n2 = |s: [C2; 2]| s[0][0] * s[0][0] + s[0][1] * s[0][1] + s[1][0] * s[1][0] + s[1][1] * s[1][1];
    let mmul = |a: &[f32], b: &[f32]| -> [f32; 8] {
        let c0 = app(a, [at(b, 0), at(b, 2)]);
        let c1 = app(a, [at(b, 1), at(b, 3)]);
        [c0[0][0], c0[0][1], c1[0][0], c1[0][1], c0[1][0], c0[1][1], c1[1][0], c1[1][1]]
    };
    let inv = |m: &[f32]| -> [f32; 8] { [m[6], m[7], -m[2], -m[3], -m[4], -m[5], m[0], m[1]] };

    let s0 = from_sphere(u);
    let mut g = inv(&d.base);
    let mut s = app(&g, [[s0[0].re as f32, s0[0].im as f32], [s0[1].re as f32, s0[1].im as f32]]);
    let mut lambda = 1.0f32;
    let mut picks = vec![];
    loop {
        let l = n2(s);
        lambda *= l;
        s = s.map(|z| z.map(|x| x / l.sqrt()));
        if lambda < eps || picks.len() == 96 {
            break;
        }
        let z = mul(s[0], [s[1][0], -s[1][1]]);
        let v = [2.0 * z[0], -2.0 * z[1], s[0][0].powi(2) + s[0][1].powi(2) - s[1][0].powi(2) - s[1][1].powi(2)];
        let value = |f: &Step| f.row[0] + f.row[1] * v[0] + f.row[2] * v[1] + f.row[3] * v[2];
        let least = |steps: &[Step], from: usize| {
            steps.iter().map(value).enumerate().map(|(i, l)| (from + i, l)).min_by(|a, b| a.1.total_cmp(&b.1))
        };
        let mut best = least(&d.steps[..d.face_count], 0);
        if let Some((_, l)) = best {
            if l > 0.8 && l < 0.9999 {
                best = best.into_iter().chain(least(&d.steps[d.face_count..], d.face_count)).min_by(|a, b| a.1.total_cmp(&b.1));
            }
        }
        match best {
            Some((i, l)) if l < 0.9999 => {
                s = app(&d.steps[i].m, s);
                g = mmul(&d.steps[i].m, &g);
                picks.push(i);
            }
            _ => break,
        }
    }
    let gi = inv(&g);
    let mut best = f32::INFINITY;
    for p in &d.points {
        let t = [[p[0], p[1]], [p[2], p[3]]];
        let w = add(mul(s[0], t[1]), mul([-s[1][0], -s[1][1]], t[0]));
        best = best.min((w[0] * w[0] + w[1] * w[1]) * lambda / n2(app(&gi, t)));
    }
    (2.0 * (best as f64).sqrt(), picks, lambda)
}

const PIXEL: f64 = 1.0 / 800.0;
/// The shader's stopping point, as a fraction of a pixel.
const EPS: f32 = 0.02 * PIXEL as f32;

#[test]
fn domains_close_up() {
    let groups = [
        ("schottky", schottky(), Some(true), false),
        ("sanov", sanov(), Some(true), false),
        ("torus", torus(), Some(true), false),
        ("gasket", gasket(), Some(true), false),
        ("figure eight", figure_eight(), Some(true), true),
        ("parabolic", parabolic(), Some(true), false),
        ("modular", modular(), Some(true), false),
        ("quasifuchsian 1", grandma(c(1.87, 0.1), c(1.87, -0.1)), Some(true), false),
        ("quasifuchsian 2", grandma(c(2.2, 0.0), c(2.2, 0.0)), Some(true), false),
        ("quasifuchsian 3", grandma(c(1.91, 0.05), c(3.0, 0.0)), Some(true), false),
        ("torsion + cusp", torsion_and_cusp(), Some(true), false),
        ("order 5", rotations(2.0 / 5.0), Some(true), false),
        ("order 7", rotations(3.0 / 7.0), Some(true), false),
        ("irrational", rotations(1.0 / PI), Some(false), false),
        ("generic", [m([r(1.), (0.3, 0.2), r(0.), r(1.)]), m([r(1.), r(0.), (0.7, 0.4), r(1.)])], Some(false), false),
        ("identity", [M::ID, M::ID], Some(true), false),
    ];
    for (name, g, complete, full) in groups {
        let start = Instant::now();
        let d = Domain::build(&g);
        println!(
            "{name:14} faces {:3} steps {:3} points {:2} cusps {} complete {:5} full {:5} {:?}",
            d.face_count, d.steps.len(), d.points.len(), d.cusp_count, d.complete, d.full, start.elapsed()
        );
        if let Some(complete) = complete {
            assert_eq!(d.complete, complete, "{name}");
            assert_eq!(d.full, full, "{name}");
        }
    }
}

/// What is needed to draw the quotient from inside.
#[test]
fn inside_the_quotient() {
    let groups = [
        ("schottky", schottky(), 1),
        ("sanov", sanov(), 2),
        ("torus", torus(), 2),
        ("figure eight", figure_eight(), 0),
        ("parabolic", parabolic(), 1),
        ("modular", modular(), 2),
        ("quasifuchsian", grandma(c(1.87, 0.1), c(1.87, -0.1)), 2),
        ("torsion + cusp", torsion_and_cusp(), 1),
        ("order 7", rotations(3.0 / 7.0), 1),
        ("fibre", fibre(), 0),
    ];
    for (name, g, surfaces) in groups {
        let d = Domain::build(&g);
        let start = Instant::now();
        let inside = Inside::build(&d, &g);
        let time = start.elapsed();
        let count = d.faces.len() + d.cuts.len();
        println!("inside {name:14} faces {:3} frames {:3} pieces {:3} {time:?}", d.faces.len(), inside.frames.len(), inside.pieces.len());
        assert_eq!((inside.exits.len(), inside.steps.len()), (count * inside.frames.len(), count * inside.frames.len()), "{name}");
        assert!(inside.ruler.iter().all(|x| x.is_finite() && *x >= 0.0), "{name}");
        assert!(inside.frames.iter().chain([&[0.0; 32]]).flatten().all(|x| x.is_finite()), "{name}");
        if surfaces > 0 {
            assert_eq!(inside.sky.iter().max(), Some(&(surfaces - 1)), "{name}");
        }
        for (i, frame) in inside.frames.iter().enumerate().skip(1) {
            // Gluing takes each frame to the one on the other side, and back, unless a face is glued to itself.
            let next = frame[28];
            if next >= 0.0 && next as usize != i {
                assert_eq!(inside.frames[next as usize][28] as usize, i, "{name}");
                let place = |f: &[f32; 32]| M::from_slice(&f[..8].iter().map(|x| *x as f64).collect::<Vec<_>>());
                let face = d.faces.iter().min_by(|a, b| {
                    let off = |f: &h3_core::faces::Face| {
                        let there = lorentz(&f.element.mul(&place(frame)))[3];
                        let other = lorentz(&place(&inside.frames[next as usize]))[3];
                        (0..4).map(|k| (there[k] - other[k]).powi(2)).sum::<f64>()
                    };
                    off(a).total_cmp(&off(b))
                });
                let moved = face.unwrap().element.mul(&place(frame));
                assert!(moved.same(&place(&inside.frames[next as usize]), 1e-4 * moved.size()), "{name} {i}");
            }
        }
        for step in &inside.steps[count..] {
            assert!(step[8] >= -1.0 && step[8] < inside.frames.len() as f32, "{name}");
        }
    }
}

/// Going around an edge of this domain doesn't quite bring the loops back to where they were. Those copies
/// shouldn't pile up, as that makes the inside view slow.
#[test]
fn loops_are_not_repeated() {
    let g = [
        m([(1.6843593158549277, 0.6267655689032242), (0.03556101131814, -1.0330443285786912), (0.014471155653516109, -1.0136784064860584), (-0.0342287323736985, -0.017539834502483507)]),
        m([(0.9940338247402535, 0.012316740991988118), (1.9898949926177647, -0.010541425665043595), (0.000057955353125116384, 0.00007416401537196019), (1.005966175259747, -0.012316740991988104)]),
    ];
    let inside = Inside::build(&Domain::build(&g), &g);
    let count = |kind: f32| inside.pieces.iter().filter(|p| p[8] == kind).count();
    assert_eq!([count(0.0), count(1.0)], [2, 2]);
}

/// The grid shouldn't leave out the best face or shortcut anywhere.
#[test]
fn grid_has_the_best_steps() {
    let riley = |x: f64, y: f64| [m([r(1.), r(1.), r(0.), r(1.)]), m([r(1.), r(0.), (x, y), r(1.)])];
    let groups = [
        ("schottky", schottky()),
        ("gasket", gasket()),
        ("figure eight", figure_eight()),
        ("modular", modular()),
        ("fibre", fibre()),
        ("golden", golden()),
        ("near the edge", riley(1.51, -1.16669)),
        ("at the edge", riley(1.51, -1.16668928)),
    ];
    for (name, g) in groups {
        let d = Domain::build(&g);
        let mut tried = 0;
        let n = 100_000;
        for v in spiral(n) {
            // As the shader finds it.
            let a = v.map(f64::abs);
            let axis = if a[0] >= a[1] && a[0] >= a[2] { 0 } else if a[1] >= a[2] { 1 } else { 2 };
            let at = |x: f64| (((x / a[axis] + 1.0) / 2.0 * GRID as f64) as usize).min(GRID - 1);
            let side = 2 * axis + (v[axis] < 0.0) as usize;
            let cell = 2 * ((side * GRID + at(v[(axis + 2) % 3])) * GRID + at(v[(axis + 1) % 3]));
            let list = |k: usize| &d.grid[d.grid[cell + k] as usize..d.grid[cell + k + 1] as usize];
            let value = |i: usize| {
                let row = d.steps[i].row.map(f64::from);
                row[0] + row[1] * v[0] + row[2] * v[1] + row[3] * v[2]
            };
            let least = |from: f64, steps: &mut dyn Iterator<Item = usize>| steps.map(value).fold(from, f64::min);
            let face = least(0.9999, &mut (0..d.face_count));
            assert_eq!(face, least(0.9999, &mut list(0).iter().map(|&i| i as usize)), "{name}: face at {v:?}");
            let shortcut = least(face, &mut (d.face_count..d.steps.len()));
            assert_eq!(shortcut, least(face, &mut list(1).iter().map(|&i| i as usize)), "{name}: shortcut at {v:?}");
            tried += list(0).len();
        }
        println!("grid {name}: {:.1} of {} faces tried on average", tried as f64 / n as f64, d.face_count);
    }
}

/// The first three letters of the product of the words of some steps, as the shader
/// finds them, and whether they are sure to be right.
fn first_letters(d: &Domain, picks: &[usize]) -> (Vec<u8>, bool) {
    let letter = |word: u32, i: u32| (d.words[(word + i / 16) as usize] >> (2 * (i % 16))) as u8 & 3;
    let word = |step: usize| d.steps[step].word;
    // Step, start and end.
    let mut pieces: Vec<(usize, u32, u32)> = vec![];
    let mut frozen = false;
    'steps: for &step in picks {
        let next = word(step);
        let (mut start, mut left) = (0, pieces.clone());
        while start < next[2] {
            let Some(last) = left.last_mut() else { break };
            let before = word(last.0);
            let gone = before[2] - last.2;
            let most = (last.2 - last.1).min(next[2] - start);
            let known = most.min((before[3] >> 16).saturating_sub(gone)).min((next[3] & 0xffff).saturating_sub(start));
            let n = (0..known).take_while(|&k| letter(before[1], gone + k) == letter(next[0], start + k)).count() as u32;
            if n == known && known < most {
                frozen = true;
                break 'steps;
            }
            start += n;
            last.2 -= n;
            if last.2 > last.1 {
                break;
            }
            left.pop();
        }
        if start < next[2] {
            if left.len() == 24 { // MAX_PIECES
                frozen = true;
                break;
            }
            left.push((step, start, next[2]));
        }
        pieces = left;
    }
    let letters = pieces.iter().flat_map(|&(s, from, to)| (from..to.min(word(s)[3] & 0xffff)).take(3).map(move |i| letter(word(s)[0], i)));
    (letters.take(3).collect(), !frozen)
}

/// The colors of long words, which mostly cancel.
#[test]
fn colors_of_long_words() {
    let riley = |x: f64, y: f64| [m([r(1.), r(1.), r(0.), r(1.)]), m([r(1.), r(0.), (x, y), r(1.)])];
    let groups = [
        ("two parabolics", riley(1.51, -1.167)),
        ("nearer the edge", riley(1.51, -1.16669)),
        ("at the edge", riley(1.51, -1.16668928)),
        ("fibre", fibre()),
        ("golden", golden()),
        ("gasket", gasket()),
        ("figure eight", figure_eight()),
    ];
    for (name, g) in groups {
        let d = Domain::build(&g);
        let given = [g[0], g[0].inv(), g[1], g[1].inv()];
        let plain: Vec<Option<Vec<u8>>> = d.steps.iter().map(|s| {
            let [i, _, length, known] = s.word;
            (length == known & 0xffff).then(|| (0..length).map(|k| (d.words[(i + k / 16) as usize] >> (2 * (k % 16))) as u8 & 3).collect())
        }).collect();
        // The words are right, where the errors in a product of so many aren't large.
        for (step, word) in d.steps.iter().zip(&plain) {
            let Some(word) = word.as_ref().filter(|w| w.len() <= 30) else { continue };
            let product = word.iter().fold(M::ID, |m, &x| m.mul(&given[x as usize]));
            let b = M([0, 1, 2, 3].map(|i| c(d.base[2 * i] as f64, d.base[2 * i + 1] as f64)));
            let inverse = M([0, 1, 2, 3].map(|i| c(step.m[2 * i] as f64, step.m[2 * i + 1] as f64)));
            let off = b.inv().mul(&product).mul(&b).mul(&inverse);
            assert!(off.is_identity(1e-2), "{name}: a word of {} letters is wrong", word.len());
        }
        let (mut unsure, mut checked, mut blank) = (0, 0, 0);
        let n = 5000;
        for u in spiral(n) {
            let picks = locate(&d, u, EPS).1;
            let (letters, sure) = first_letters(&d, &picks);
            unsure += !sure as usize;
            blank += (letters.is_empty() && !picks.is_empty()) as usize;
            if let Some(words) = picks.iter().map(|&i| plain[i].as_ref()).collect::<Option<Vec<_>>>() {
                let mut product: Vec<u8> = vec![];
                for &x in words.into_iter().flatten() {
                    if product.last() == Some(&(x ^ 1)) { product.pop(); } else { product.push(x); }
                }
                checked += 1;
                assert!(!sure || letters == product[..product.len().min(3)], "{name}: {letters:?} {:?}", &product[..3]);
            }
        }
        let longest = d.steps.iter().map(|s| s.word[2]).max().unwrap();
        println!("colors {name}: longest word {longest}, {} KB of words; of {n} points {checked} checked, {unsure} unsure, {blank} blank", d.words.len() / 256);
        assert!(blank == 0 && unsure <= n / 1000, "{name}");
    }
}

/// The walks that a density map is made of, tried on groups whose limit sets are known, in the
/// shader's precision.
#[test]
fn walks_stay_on_the_limit_set() {
    let edge = [m([r(1.), r(1.), r(0.), r(1.)]), m([r(1.), r(0.), (1.51, -1.167), r(1.)])];
    for (name, g) in [("schottky", schottky()), ("gasket", gasket()), ("torus", torus()), ("near the edge", edge)] {
        let d = Domain::build(&g);
        assert!(d.complete && d.letters.is_empty(), "{name}");
        let Limits::Many(letters) = limits(&g) else { panic!("{name}") };
        assert_eq!(letters.len(), 4);
        let mut seed = 88172645463325252;
        let mut worst = 0.0f64;
        for first in 0..4 {
            let (mut s, mut last) = (letters[first].start, first);
            for _ in 0..2000 {
                let options: Vec<(usize, [f32; 4], f64)> = (0..4)
                    .filter(|&i| letters[last].inverse as usize != i)
                    .map(|i| {
                        let a = &letters[i].m;
                        let row = |k: usize| [
                            a[k] * s[0] - a[k + 1] * s[1] + a[k + 2] * s[2] - a[k + 3] * s[3],
                            a[k] * s[1] + a[k + 1] * s[0] + a[k + 2] * s[3] + a[k + 3] * s[2],
                        ];
                        let ([x, y], [z, w]) = (row(0), row(4));
                        let size = x * x + y * y + z * z + w * w;
                        (i, [x, y, z, w].map(|t| t / size.sqrt()), 1.0 / (size as f64).powi(2))
                    })
                    .collect();
                let mut left = (random(&mut seed) + 2.0) / 4.0 * options.iter().map(|o| o.2).sum::<f64>();
                let pick = options.iter().find(|o| { left -= o.2; left < 0.0 }).unwrap_or(options.last().unwrap());
                (last, s) = (pick.0, pick.1);
                let t = s.map(f64::from);
                let u = [2.0 * (t[0] * t[2] + t[1] * t[3]), -2.0 * (t[1] * t[2] - t[0] * t[3]), t[0] * t[0] + t[1] * t[1] - t[2] * t[2] - t[3] * t[3]];
                worst = worst.max(limit_distance(&d, scale(u, 1.0 / dot(u, u).sqrt()), EPS).0);
            }
        }
        println!("walks {name}: at most {:.3} px from the limit set", worst / PIXEL);
        assert!(worst < PIXEL, "{name}");
    }

    let turn = |t: f64| m([(t.cos(), t.sin()), r(0.), r(0.), (t.cos(), -t.sin())]);
    let kinds = |g: [M; 2]| { let d = Domain::build(&g); (d.proof.is_some(), d.points.len(), d.letters.len()) };
    // Not discrete, but keeps two points, or only turns the ball.
    assert_eq!(kinds([turn(1.0), m([r(2.), r(0.), r(0.), r(0.5)])]), (true, 2, 0));
    let tilted = m([(1f64.cos(), 0.), (0., 1f64.sin()), (0., 1f64.sin()), (1f64.cos(), 0.)]);
    assert_eq!(kinds([turn(1.0), tilted]), (true, 0, 0));
    assert_eq!(kinds([m([r(1.), r(1.), r(0.), r(1.)]), m([r(1.), r(0.), r(0.9), r(1.)])]), (true, 0, 4));
}

/// Translations along the same line, whose lengths may have a common divisor.
#[test]
fn translations() {
    let t = |x: f64, y: f64| m([r(1.), (x, y), r(0.), r(1.)]);
    let d = |x: f64, a: f64| m([(x * a.cos(), x * a.sin()), r(0.), r(0.), (a.cos() / x, -a.sin() / x)]);
    let k = m([(1., 0.5), r(0.3), (0.2, -0.4), (1., 0.1)]).normalized().unwrap();
    let dense = Some(Proof::Translations);
    for (name, g, proof, complete) in [
        ("2 and 3", [d(2., 0.), d(3., 0.)], dense, false),
        ("2 and 3 with a turn", [d(2., 0.), d(3., 0.7)], dense, false),
        ("2 and 8", [d(2., 0.), d(8., 0.)], None, true),
        ("4 and 8", [d(4., 0.), d(8., 0.)], None, true),
        ("parabolics by 1 and sqrt 2", [t(1., 0.), t(2f64.sqrt(), 0.)], dense, false),
        ("parabolics by 1 and 1.5", [t(1., 0.), t(1.5, 0.)], None, true),
        ("parabolics by 1 and sqrt 2 i", [t(1., 0.), t(0., 2f64.sqrt())], None, true),
        ("parabolics by 1 and 1 + 1e-7 i", [t(1., 0.), t(1., 1e-7)], None, true),
    ] {
        for (moved, g) in [("", g), (", moved", g.map(|x| k.mul(&x).mul(&k.inv())))] {
            let d = Domain::build(&g);
            assert_eq!((d.proof, d.complete, d.imprecise), (proof, complete, false), "{name}{moved}");
        }
    }
    // Entries that really are too large.
    assert!(Domain::build(&[m([r(1e9), r(1e9), r(1e9), r(1e9 + 1e-9)]), t(1., 0.)]).imprecise);
    // With small entries there should always be enough precision.
    let mut seed = 88172645463325252;
    for _ in 0..1500 {
        let mut e = || (random(&mut seed), random(&mut seed));
        let g = [m([e(), e(), e(), e()]), m([e(), e(), e(), e()])];
        assert!(!Domain::build(&g).imprecise, "{g:?}");
    }
}

/// Elements with a common fixed point, which Jørgensen's inequality says nothing about.
#[test]
fn common_fixed_points() {
    let t = |x: f64, y: f64| m([r(1.), (x, y), r(0.), r(1.)]);
    let turn = |angle: f64, scale: f64| m([(scale * angle.cos(), scale * angle.sin()), (0., -1.), r(0.), r(1.)]);
    let k = m([(1., 0.5), r(0.3), (0.2, -0.4), (1., 0.1)]).normalized().unwrap();
    let dense = Some(Proof::FixedPoint);
    let order = |n: f64| [turn(2.0 * PI / n, 1.), t(2., 0.)];
    for (name, g, proof, complete) in [
        ("scaling", [m([(1.5423960883496548, 0.8824890417986753), (0., -1.), r(0.), r(1.)]), t(2., 0.)], dense, false),
        ("scaling by a little", [turn(0., 1.001), t(2., 0.)], dense, false),
        ("both scaling", [turn(0.3, 1.5), m([r(3.), r(1.), r(0.), r(1.)])], dense, false),
        ("order 5", order(5.), dense, false),
        ("order 7", order(7.), dense, false),
        ("order 2", order(2.), None, true),
        ("order 3", order(3.), None, true),
        ("order 4", order(4.), None, true),
        ("order 6", order(6.), None, true),
        ("same axis", [m([r(2.), r(0.), r(0.), r(1.)]), m([r(4.), r(0.), r(0.), r(1.)])], None, true),
    ] {
        for (moved, g) in [("", g), (", moved", g.map(|x| k.mul(&x).mul(&k.inv())))] {
            let start = Instant::now();
            let d = Domain::build(&g);
            println!("fixed point: {name}{moved}: {:?}, {} faces, {:.1} ms", d.proof, d.face_count, 1e3 * start.elapsed().as_secs_f64());
            assert_eq!((d.proof, d.complete), (proof, complete), "{name}{moved}");
        }
    }
}

/// The distances drawn should be about right close to the edge, where the domain has many
/// faces and the gaps in the limit set are small.
#[test]
fn distances_near_the_edge() {
    let riley = |x: f64, y: f64| [m([r(1.), r(1.), r(0.), r(1.)]), m([r(1.), r(0.), (x, y), r(1.)])];
    for (name, g) in [("two parabolics", riley(1.51, -1.167)), ("nearer the edge", riley(1.51, -1.16669)), ("at the edge", riley(1.51, -1.16668928))] {
        let d = Domain::build(&g);
        // Whether a point is within a tenth of a pixel of the limit set, which doesn't
        // depend on the points chosen: the derivative says so.
        let on_limit_set = |u: V3| locate(&d, u, 0.1 * PIXEL as f32).2 < 0.1 * PIXEL as f32;
        let mut ratios: Vec<f64> = vec![];
        for u in spiral(1500) {
            let (got, _) = limit_distance(&d, u, EPS);
            if got < PIXEL {
                continue;
            }
            // Looks on larger and larger circles for a limit point.
            let e1 = cross(u, [0.3, 0.5, 0.81]);
            let e1 = scale(e1, 1.0 / dot(e1, e1).sqrt());
            let e2 = cross(u, e1);
            let mut radius = 0.25 * PIXEL;
            let found = |radius: f64| (0..48).any(|k| {
                let (y, x) = (k as f64 * PI / 24.0 + radius * 977.0).sin_cos();
                let v = [0, 1, 2].map(|i| u[i] + radius * (x * e1[i] + y * e2[i]));
                on_limit_set(scale(v, 1.0 / dot(v, v).sqrt()))
            });
            while radius < 1.0 && !found(radius) {
                radius *= 1.15;
            }
            ratios.push(got / radius);
        }
        ratios.sort_by(f64::total_cmp);
        let at = |q: f64| ratios[(q * (ratios.len() - 1) as f64) as usize];
        println!("distances {name}: {} points; {} in gaps, drawn/found {:.2} in the middle, {:.2} at 90%, {:.2} at most", d.points.len(), ratios.len(), at(0.5), at(0.9), at(1.0));
        assert!(at(0.5) < 1.15 && at(0.9) < 1.5, "{name}");
    }
}

/// Discrete but geometrically infinite, so with no finite-sided domain: the fibre of
/// the figure-eight knot complement, and a point on the boundary of Maskit's slice.
fn fibre() -> [M; 2] {
    let h = 3f64.sqrt() / 2.0;
    [m([(0.5, h), r(1.), (-0.5, h), r(1.)]), m([r(1.), r(1.), (-0.5, h), (0.5, h)])]
}
fn golden() -> [M; 2] {
    [m([(1.6168866453, -0.7056734968), (0., -1.), (0., -1.), r(0.)]), m([r(1.), r(2.), r(0.), r(1.)])]
}

/// A repeatable source of numbers from -1 to 1.
fn random(seed: &mut u64) -> f64 {
    *seed ^= *seed << 13;
    *seed ^= *seed >> 7;
    *seed ^= *seed << 17;
    (*seed >> 11) as f64 / (1u64 << 52) as f64 - 1.0
}

#[test]
fn proofs_of_indiscreteness_are_sound() {
    let with_inverses = |g: &[M; 2]| g.iter().map(|g| g.normalized().unwrap()).flat_map(|g| [g, g.inv()]).map(Approx::rounded).collect::<Vec<Approx>>();
    // Includes groups where the inequality is an equality.
    let discrete = [
        ("schottky", schottky()), ("sanov", sanov()), ("torus", torus()), ("gasket", gasket()), ("figure eight", figure_eight()),
        ("parabolic", parabolic()), ("modular", modular()), ("torsion + cusp", torsion_and_cusp()), ("order 5", rotations(0.4)),
        ("order 7", rotations(3. / 7.)), ("quasifuchsian", grandma(c(1.87, 0.1), c(1.87, -0.1))), ("fibre", fibre()), ("golden", golden()),
    ];
    let mut seed = 88172645463325252;
    for (name, g) in discrete {
        assert_eq!(find_proof_in_words(&with_inverses(&g), LONG), None, "{name}");
        // Changing coordinates changes the rounding errors.
        for _ in 0..5 {
            let t = M([0; 4].map(|_| c(random(&mut seed), random(&mut seed)))).normalized().unwrap();
            let h = g.map(|m| t.mul(&m.normalized().unwrap()).mul(&t.inv()));
            assert_eq!(find_proof_in_words(&with_inverses(&h), LONG), None, "{name}, moved");
        }
    }
    assert_eq!(Domain::build(&rotations(1.0 / PI)).proof, Some(Proof::Rotation));

    // Random groups: there must never be both a domain and a proof.
    let (mut domains, mut proofs, mut neither, mut worst) = (0, 0, 0, 0.0f64);
    for _ in 0..400 {
        let size = 1.2 + random(&mut seed);
        let g = [0; 2].map(|_| M([0; 4].map(|_| c(size * random(&mut seed), size * random(&mut seed)))));
        let start = Instant::now();
        let d = Domain::build(&g);
        worst = worst.max(start.elapsed().as_secs_f64());
        let proof = find_proof_in_words(&with_inverses(&g), LONG);
        assert!(!(d.complete && proof.is_some()), "{g:?}");
        assert!(d.proof.is_none() || d.outline.is_empty());
        if d.complete { domains += 1 } else if d.proof.is_some() { proofs += 1 } else { neither += 1 }
    }
    println!("random groups: {domains} with a domain, {proofs} proved indiscrete, {neither} undecided; slowest {:.0} ms", 1e3 * worst);
}

/// A number with twice the digits: the sum of two, the second much smaller.
#[derive(Clone, Copy)]
struct Double(f64, f64);

impl Double {
    fn add(self, o: Double) -> Double {
        let sum = self.0 + o.0;
        let part = sum - self.0;
        let low = (self.0 - (sum - part)) + (o.0 - part) + self.1 + o.1;
        Double(sum + low, low - ((sum + low) - sum))
    }
    fn mul(self, o: Double) -> Double {
        let product = self.0 * o.0;
        let low = self.0.mul_add(o.0, -product) + self.0 * o.1 + self.1 * o.0;
        Double(product + low, low - ((product + low) - product))
    }
    fn neg(self) -> Double {
        Double(-self.0, -self.1)
    }
}

type Precise = [[Double; 2]; 4];

fn precise(m: &M) -> Precise {
    m.0.map(|z| [Double(z.re, 0.0), Double(z.im, 0.0)])
}
fn precise_mul(a: Precise, b: Precise) -> Precise {
    let add = |a: [Double; 2], b: [Double; 2]| [a[0].add(b[0]), a[1].add(b[1])];
    let times = |a: [Double; 2], b: [Double; 2]| {
        [a[0].mul(b[0]).add(a[1].mul(b[1]).neg()), a[0].mul(b[1]).add(a[1].mul(b[0]))]
    };
    [(0, 0), (0, 1), (2, 0), (2, 1)].map(|(i, j)| add(times(a[i], b[j]), times(a[i + 1], b[j + 2])))
}
fn precise_inv(m: Precise) -> Precise {
    let neg = |a: [Double; 2]| a.map(Double::neg);
    [m[3], neg(m[1]), neg(m[2]), m[0]]
}

/// Applies random Nielsen moves, which change the generators but not the group. The
/// entries can grow on the way and then cancel, so without the extra digits the result
/// could generate another group.
fn scramble(g: &[M; 2], moves: usize, seed: &mut u64) -> [M; 2] {
    let mut g = g.map(|m| precise(&m.normalized().unwrap()));
    for _ in 0..moves {
        let i = (random(seed) < 0.0) as usize;
        let s = g[1 - i];
        let s = if random(seed) < 0.0 { precise_inv(s) } else { s };
        g[i] = if random(seed) < 0.0 { precise_mul(g[i], s) } else { precise_mul(s, g[i]) };
    }
    g.map(|m| M(m.map(|z| c(z[0].0, z[1].0))))
}

/// The bound on the error in the product of a word has to hold, but not be far above it.
#[test]
fn word_errors_are_bounded() {
    let mut seed = 88172645463325252;
    let (mut most, mut checked, mut ratios) = (0.0f64, 0, vec![]);
    let edge = [m([(1.63, -0.86), (0., -1.), (0., -1.), r(0.)]), m([r(1.), r(2.), r(0.), r(1.)])];
    for g in [edge, schottky(), figure_eight(), gasket(), grandma(c(1.9, 0.4), c(1.6, 0.3))] {
        let g = g.map(|m| m.normalized().unwrap());
        let letters = [g[0], g[0].inv(), g[1], g[1].inv()];
        for _ in 0..1500 {
            // Going back over the letters now and then, so that the product isn't always long.
            let half: Vec<u8> = (0..1 + (20.0 * (random(&mut seed) + 1.0)) as usize).map(|_| (2.0 * (random(&mut seed) + 1.0)) as u8).collect();
            let mut word = half.clone();
            word.push((2.0 * (random(&mut seed) + 1.0)) as u8);
            word.extend(half.iter().rev().map(|x| x ^ 1));
            let found = product(&letters, &word);
            if !found.err.is_finite() {
                continue;
            }
            let exact = word.iter().fold(precise(&M::ID), |p, &x| precise_mul(p, precise(&letters[x as usize])));
            let error = (0..4).map(|i| {
                let [re, im] = exact[i];
                let z = found.m.0[i];
                ((z.re - re.0) - re.1).powi(2) + ((z.im - im.0) - im.1).powi(2)
            }).sum::<f64>().sqrt();
            assert!(error <= found.err, "{word:?}: {error:e} but at most {:e}", found.err);
            most = most.max(error / found.err);
            ratios.push(found.err / error.max(1e-300));
            checked += 1;
        }
    }
    ratios.sort_by(f64::total_cmp);
    println!("word errors: {checked} words, at most {most:.2} of the bound, which is {:.0} times too big in the middle", ratios[checked / 2]);
    assert!(checked > 3000);
}

/// A group too close to the edge of the discrete groups to settle should look like the
/// finite ones just inside it. So it needs all the faces that they have.
#[test]
fn unfinished_domains_match_their_neighbours() {
    let g = |x: f64, y: f64| [m([r(1.), r(1.), r(0.), r(1.)]), m([r(1.), r(0.), (x, y), r(1.)])];
    for (x, y) in [(0.9, -1.3197948033735152), (1.3, -1.2301532616466284), (1.51, -1.1666892774403097)] {
        let [a, b] = [y - 1e-9, y].map(|y| Domain::build(&g(x, y)));
        println!("neighbours: {} and {} faces, leaving {:.2}% and {:.2}%", a.face_count, b.face_count, left_over(&a), left_over(&b));
        assert!(a.complete && !b.complete && b.guess.is_some());
        assert!((left_over(&a) - left_over(&b)).abs() < 0.05);
    }
}

/// Dragging an entry across the edge of the discrete groups. Close to it on the other side
/// the groups should be proved not discrete, not left as unknown.
#[test]
fn crossing_the_edge() {
    let g = |x: f64, y: f64| [m([(x, y), (0., -1.), (0., -1.), r(0.)]), m([r(1.), r(2.), r(0.), r(1.)])];
    assert_eq!(Domain::build(&g(1.63, -0.86)).proof, Some(Proof::Jorgensen));
    let along: Vec<(f64, f64)> =
        (0..200).map(|k| (1.62 + 2e-4 * k as f64, 1.38)).chain((0..350).map(|k| (1.653, 1.4 - 8e-3 * k as f64))).collect();
    let [mut complete, mut proved, mut neither] = [0; 3];
    for &(x, y) in &along {
        let d = Domain::build(&g(x, y));
        *if d.complete { &mut complete } else if d.proof.is_some() { &mut proved } else { &mut neither } += 1;
        assert!(d.complete || d.proof.is_some() || d.guess.is_some(), "{x} {y}");
    }
    println!("crossing the edge: {complete} with a domain, {proved} proved indiscrete, {neither} undecided");
    assert!(neither <= 2);
}

/// The percentage of the sphere inside every face.
fn left_over(d: &Domain) -> f64 {
    let inside = |u: &V3| d.steps[..d.face_count].iter().all(|f| f.row[0] as f64 + (0..3).map(|i| f.row[i + 1] as f64 * u[i]).sum::<f64>() >= 1.0);
    spiral(10_000).filter(inside).count() as f64 / 100.0
}

/// Long generators lose precision when they cancel. That must never be taken for
/// proof that the group isn't discrete, and mustn't matter unless they are long.
#[test]
fn scrambled_generators() {
    let mut seed = 88172645463325252;
    let groups = [
        ("schottky", schottky()), ("gasket", gasket()), ("figure eight", figure_eight()), ("modular", modular()), ("order 7", rotations(3. / 7.)),
        ("quasifuchsian", grandma(c(1.87, 0.1), c(1.87, -0.1))), ("fibre", fibre()), ("golden", golden()),
    ];
    for (name, g) in groups {
        let plain = Domain::build(&g);
        // By the size of the largest entries: up to about 10, 100, 1000, or more.
        let (mut count, mut same, mut imprecise, mut class) = ([0; 4], [0; 4], [0; 4], [0; 4]);
        for k in 0..150 {
            let h = scramble(&g, 1 + k % 15, &mut seed);
            let size = h.iter().map(|m| m.orbit_point().0).fold(0.0, f64::max);
            let bin = [1e2, 1e4, 1e6].iter().filter(|&&s| size >= s).count();
            let d = Domain::build(&h);
            assert_eq!(d.proof, None, "{name} {h:?}");
            count[bin] += 1;
            if let (Some(a), Some(b)) = (&d.class, &plain.class) {
                // It may say less, but nothing different.
                class[bin] += (a == b) as usize;
                assert!(a.name == b.name || a.name == "Geometrically finite" || (a.name == "Fuchsian" && b.name == "Schottky"), "{name} {a:?}");
                for (label, value) in &a.details {
                    let same = b.details.iter().find(|d| d.0 == *label).map_or(false, |d| d.1 == *value);
                    assert!(same, "{name} {a:?}");
                }
            }
            // The golden example is only given to 10 decimal places. In exact arithmetic, only 61 of its simple
            // closed curves have small traces, so that group is geometrically finite, and it is right to find a
            // domain.
            let found = name == "golden" && d.complete;
            assert!(plain.complete || !d.complete || found, "{name} {h:?}");
            imprecise[bin] += d.imprecise as usize;
            same[bin] += (!d.imprecise && (d.complete == plain.complete || found) && (left_over(&d) - left_over(&plain)).abs() < 0.5) as usize;
        }
        println!("{name:13} scrambled, by size: {count:?} groups, {same:?} with the same result, {imprecise:?} too imprecise, {class:?} with the same class");
        assert!(same[0] == count[0], "{name}");
        assert!(same[1] as f64 >= 0.8 * count[1] as f64, "{name}");
    }
    // Scrambling must not hide a proof either.
    let g = [m([r(1.), (0.3, 0.2), r(0.), r(1.)]), m([r(1.), r(0.), (0.7, 0.4), r(1.)])];
    assert!((0..20).all(|_| Domain::build(&scramble(&g, 6, &mut seed)).proof.is_some()));
}

#[test]
fn classes() {
    let h = 3f64.sqrt() / 2.0;
    let (t, s) = (m([r(1.), r(1.), r(0.), r(1.)]), m([r(0.), r(-1.), r(1.), r(0.)]));
    let turn = |n: f64| m([((PI / n).cos(), (PI / n).sin()), r(0.), r(0.), ((PI / n).cos(), -(PI / n).sin())]);
    let to = |z: (f64, f64)| m([r(1.), z, r(0.), r(1.)]);
    let about = |z: (f64, f64), g: M| to(z).mul(&g).mul(&to(z).inv());
    let grow = |k: f64| m([r(k), r(0.), r(0.), r(1. / k)]);
    // Rotations of orders p and q with a product of order r.
    let triangle = |p: f64, q: f64, o: f64| {
        let ([a, b], tr) = ([p, q].map(|n| (PI / n).sin_cos()), 2.0 * (PI / o).cos());
        // The second is the first kind of matrix, moved up by a factor k².
        let k = ((tr + 2.0 * a.1 * b.1) / (a.0 * b.0)).max(0.0);
        let k = (k + (k * k - 4.0).max(0.0).sqrt()) / 2.0;
        [m([r(a.1), r(a.0), r(-a.0), r(a.1)]), m([r(b.1), r(b.0 * k), r(-b.0 / k), r(b.1)])]
    };
    // The icosahedral group, from generators of orders 5 and 3.
    let icosahedral = {
        let x = PI / 5.0;
        let y = 1.0 / (2.0 * x.tan());
        let z = (0.75 - y * y).sqrt();
        [turn(5.0), m([(0.5, y), r(z), r(-z), (0.5, -y)])]
    };
    let mv = m([r(1.2), (0.3, 0.1), (0.1, -0.2), (0.9, 0.2)]).normalized().unwrap();
    let moved = |g: &[M]| -> Vec<M> { g.iter().map(|g| mv.mul(&g.normalized().unwrap()).mul(&mv.inv())).collect() };
    // Dehn filling on the figure eight knot with a cone angle of 2π/n: the generators
    // become rotations, still with wa = bw for w = a⁻¹bab⁻¹.
    let filled = |n: usize| {
        let pair = |x: f64, u: C| {
            let (p, q) = (c(x.cos(), x.sin()), c(x.cos(), -x.sin()));
            (M([p, c(1., 0.), c(0., 0.), q]), M([p, c(0., 0.), u, q]))
        };
        let wrong = |x: f64, u: C| {
            let (a, b) = pair(x, u);
            let w = a.inv().mul(&b).mul(&a).mul(&b.inv());
            w.mul(&a).0[1] - b.mul(&w).0[1]
        };
        let mut u = c(0.5, -h);
        for k in 1..=200 {
            let x = PI / n as f64 * k as f64 / 200.0;
            for _ in 0..20 {
                let d = c(1e-6, 0.);
                let slope = (wrong(x, u + d) - wrong(x, u - d)).scale(0.5e6);
                u = u - wrong(x, u).div(slope);
            }
        }
        let (a, b) = pair(PI / n as f64, u);
        vec![a, b]
    };
    let cases: Vec<(&str, Vec<M>, &str)> = vec![
        ("identity", vec![M::ID, M::ID], "Finite; Group: trivial"),
        ("order 5", rotations(2. / 5.).to_vec(), "Finite; Group: cyclic, order 5"),
        ("orders 2, 3", vec![turn(2.), turn(3.)], "Finite; Group: cyclic, order 6"),
        ("four", vec![turn(2.), s], "Finite; Group: Klein four-group"),
        ("dihedral 7", vec![turn(7.), s], "Finite; Group: dihedral, order 14"),
        ("dihedral 90", vec![turn(90.), s], "Finite; Group: dihedral, order 180"),
        ("tetrahedral", vec![turn(2.), m([(0.5, 0.5), (0.5, 0.5), (-0.5, 0.5), (0.5, -0.5)])], "Finite; Group: tetrahedral, order 12"),
        ("octahedral", vec![turn(4.), m([(0.5, 0.5), (0.5, 0.5), (-0.5, 0.5), (0.5, -0.5)])], "Finite; Group: octahedral, order 24"),
        ("icosahedral", icosahedral.to_vec(), "Finite; Group: icosahedral, order 60"),
        ("Z", vec![t], "Elementary; Group: ℤ, parabolic"),
        ("Z2", parabolic().to_vec(), "Elementary; Group: ℤ², parabolic"),
        ("D parabolic", vec![turn(2.), about(r(1.), turn(2.))], "Elementary; Group: infinite dihedral, parabolic"),
        ("2222", vec![turn(2.), t, to((0.3, 1.1))], "Elementary; Group: Euclidean (2, 2, 2, 2)"),
        ("333", vec![turn(3.), about(r(1.), turn(3.))], "Elementary; Group: Euclidean triangle group (3, 3, 3)"),
        ("244", vec![turn(4.), about(r(1.), turn(2.))], "Elementary; Group: Euclidean triangle group (2, 4, 4)"),
        ("236", vec![turn(3.), about(r(1.), turn(2.))], "Elementary; Group: Euclidean triangle group (2, 3, 6)"),
        ("Z loxodromic", vec![grow(1.5)], "Elementary; Group: ℤ, loxodromic"),
        ("Z x Z/3", vec![grow(1.5), turn(3.)], "Elementary; Group: ℤ × ℤ/3, loxodromic"),
        ("Z x Z/3 twisted", vec![grow(1.5), grow(1.5).mul(&turn(3.))], "Elementary; Group: ℤ × ℤ/3, loxodromic"),
        ("D loxodromic", vec![grow(1.5), s], "Elementary; Group: infinite dihedral, loxodromic"),
        ("line", vec![grow(1.5).mul(&turn(3.)), s, turn(3.)], "Elementary; Group: preserves a line, with rotations of order 3 about it"),
        ("schottky", schottky().to_vec(), "Schottky; Group: free of rank 2; Limit set: Cantor set; Volume: infinite; Cusps: none; Torsion: none"),
        ("schottky, real", vec![m([r(2.), r(3.), r(1.), r(2.)]), m([r(5.), r(24.), r(1.), r(5.)])], "Schottky; Group: free of rank 2; Limit set: Cantor set in a circle; Also: Fuchsian; Volume: infinite; Cusps: none; Torsion: none"),
        ("sanov", sanov().to_vec(), "Fuchsian; Group: free of rank 2; Surface: sphere, triangle group (∞, ∞, ∞); Limit set: circle; Volume: infinite; Cusps: 3; Torsion: none"),
        ("torus", torus().to_vec(), "Fuchsian; Group: free of rank 2; Surface: punctured torus; Limit set: circle; Volume: infinite; Cusps: 1; Torsion: none"),
        ("two cusps", vec![m([r(1.), r(3.), r(0.), r(1.)]), m([r(1.), r(0.), r(3.), r(1.)])], "Fuchsian; Group: free of rank 2; Limit set: Cantor set in a circle; Volume: infinite; Cusps: 2; Torsion: none"),
        ("modular", modular().to_vec(), "Fuchsian; Surface: sphere, triangle group (2, 3, ∞); Limit set: circle; Volume: infinite; Cusps: 1; Torsion: order 2, 3"),
        ("237", triangle(2., 3., 7.).to_vec(), "Fuchsian; Surface: sphere, triangle group (2, 3, 7); Limit set: circle; Volume: infinite; Cusps: none; Torsion: order 2, 3, 7"),
        ("345", triangle(3., 4., 5.).to_vec(), "Fuchsian; Surface: sphere, triangle group (3, 4, 5); Limit set: circle; Volume: infinite; Cusps: none; Torsion: order 3, 4, 5"),
        ("swapped", vec![t, s, m([(0., 1.), r(0.), r(0.), (0., -1.)])], "Extended Fuchsian; Limit set: circle; Volume: infinite; Cusps: 1; Torsion: order 2, 3"),
        ("quasifuchsian", grandma(c(1.87, 0.1), c(1.87, -0.1)).to_vec(), "Quasifuchsian; Group: free of rank 2; Surface: punctured torus; Limit set: Jordan curve; Volume: infinite; Cusps: 1; Torsion: none"),
        ("cusped", grandma(c(2., 0.), c(2.2, 0.3)).to_vec(), "Geometrically finite; Group: free of rank 2; Surface: punctured torus; Accidental parabolics: 1; Volume: infinite; Cusps: 2; Torsion: none"),
        ("gasket", gasket().to_vec(), "Geometrically finite; Group: free of rank 2; Surface: punctured torus; Accidental parabolics: 2; Volume: infinite; Cusps: 3; Torsion: none"),
        ("figure eight", figure_eight().to_vec(), "Finite volume; Limit set: whole sphere; Volume: 2.029883; Cusps: 1; Torsion: none"),
        ("whitehead", vec![to(r(2.)), to((0., 1.)), m([r(1.), r(0.), (-1., -1.), r(1.)])], "Finite volume; Limit set: whole sphere; Volume: 3.663862; Cusps: 2; Torsion: none"),
        ("picard", vec![t, s, to((0., 1.)), m([(0., 1.), r(0.), r(0.), (0., -1.)])], "Finite volume; Limit set: whole sphere; Volume: 0.305322; Cusps: 1; Torsion: order 2, 3"),
        ("eisenstein", vec![t, s, m([(0.5, h), r(0.), r(0.), (0.5, -h)])], "Finite volume; Limit set: whole sphere; Volume: 0.169157; Cusps: 1; Torsion: order 2, 3"),
        ("filled 4", filled(4), "Finite volume; Limit set: whole sphere; Volume: 0.507471; Cusps: none (compact); Torsion: order 4"),
        ("filled 5", filled(5), "Finite volume; Limit set: whole sphere; Volume: 0.937207; Cusps: none (compact); Torsion: order 5"),
    ];
    let mut wrong = 0;
    for (name, g, want) in &cases {
        // Changing coordinates mustn't matter.
        for (g, moved) in [(g.clone(), ""), (moved(g), ", moved")] {
            let d = Domain::build(&g);
            let got = d.class.map_or("no domain".into(), |c| c.details.iter().fold(c.name.to_string(), |s, (label, value)| format!("{s}; {label}: {value}")));
            if got != *want {
                println!("class of {name}{moved}\n  got  {got}\n  want {want}");
                wrong += 1;
            }
        }
    }
    println!("classes: {} groups, {wrong} wrong", 2 * cases.len());
    assert_eq!(wrong, 0);
}

/// Groups on two parabolics, near the edge of the discrete ones.
#[test]
fn near_the_edge() {
    let pair = |x: f64, y: f64| [m([r(1.), r(1.), r(0.), r(1.)]), m([r(1.), r(0.), (x, y), r(1.)])];
    // The first of these are known not to be discrete, from exact arithmetic.
    for y in [-1.25, -1.2505, -1.251, -1.2515] {
        assert_eq!(Domain::build(&pair(1.4, y)).proof, Some(Proof::Jorgensen), "{y}");
    }
    for (x, y) in [(1.4, -1.252), (1.395830, -1.252571), (1.403356, -1.254558)] {
        assert!(Domain::build(&pair(x, y)).complete, "{x} {y}");
    }
    let results: Vec<[usize; 3]> = std::thread::scope(|s| {
        let check = |part: usize| (0..600).map(move |k| 6 * k + part).fold([0; 3], |[complete, proved, neither], k| {
            let d = Domain::build(&pair(1.3 + 0.004 * (k / 60) as f64, -1.36 + 0.004 * (k % 60) as f64));
            assert!(!(d.complete && d.proof.is_some()));
            let (a, b) = (d.complete as usize, d.proof.is_some() as usize);
            [complete + a, proved + b, neither + 1 - a - b]
        });
        let threads: Vec<_> = (0..6).map(|part| s.spawn(move || check(part))).collect();
        threads.into_iter().map(|t| t.join().unwrap()).collect()
    });
    let [complete, proved, neither] = [0, 1, 2].map(|i| results.iter().map(|r| r[i]).sum::<usize>());
    println!("two parabolics: {complete} with a domain, {proved} proved indiscrete, {neither} undecided");
    assert!(neither < 5);
}

/// Going from geometrically finite groups to ones that aren't discrete, what is between
/// them should look geometrically infinite.
#[test]
fn edges_look_infinite() {
    let riley = |z: C| [m([r(1.), r(1.), r(0.), r(1.)]), M([c(1., 0.), c(0., 0.), z, c(1., 0.)])];
    // This has 94 faces.
    assert!(Domain::build(&riley(c(1.51, -1.1671724135))).complete);
    // These have more, and are within 1e-6 of ones that aren't discrete. In exact arithmetic, only a few of
    // their simple closed curves have small traces, so they are geometrically finite.
    for (x, y) in [(1.74, 0.9107182), (1.9301217, 0.8), (2.3755468437, 0.58), (1.5713262103, 1.06)] {
        assert!(Domain::build(&riley(c(x, y))).complete, "{x} {y}");
    }
    let mut paths: Vec<(&str, Box<dyn Fn(f64) -> [M; 2] + Send>)> = vec![];
    for x in [0.2, 0.9, 1.3, 1.51, 2.3, 3.1] {
        paths.push(("two parabolics", Box::new(move |t| riley(c(x, -4. + 4. * t)))));
    }
    for x in [0.1, 0.45, 0.7, 0.93] {
        paths.push(("maskit", Box::new(move |t| {
            [M([c(0., -1.) * c(x, 3. - 2. * t), c(0., -1.), c(0., -1.), c(0., 0.)]), m([r(1.), r(2.), r(0.), r(1.)])]
        })));
    }
    for (a, b) in [(c(1.9, 0.4), c(1.6, 0.3)), (c(1.5, 0.1), c(2.4, 0.9)), (c(1.6, 0.2), c(1.7, 0.1))] {
        paths.push(("punctured torus", Box::new(move |t| grandma(c(3. - 3. * t, 0.) + a.scale(t), c(3. - 3. * t, 0.) + b.scale(t)))));
    }
    for (p, q) in [((0.3, 0.2), (0.7, 0.4)), ((0.9, -0.3), (0.2, 0.8)), ((0.1, 0.6), (-0.5, 0.9)), ((0.5, 0.5), (0.4, -0.7))] {
        let from = schottky();
        paths.push(("free", Box::new(move |t| {
            let mix = |a: M, b: [(f64, f64); 4]| M([0, 1, 2, 3].map(|i| a.0[i].scale(1. - t) + c(b[i].0, b[i].1).scale(t)));
            [mix(from[0], [(1.1, 0.2), p, (0.4, 0.1), (1., 0.)]), mix(from[1], [(0.9, 0.3), (0.2, 0.1), q, (1., -0.2)])]
        })));
    }
    let results: Vec<_> = std::thread::scope(|s| {
        let threads: Vec<_> = paths.into_iter().map(|(name, f)| s.spawn(move || {
            let complete = |t: f64| Domain::build(&f(t)).complete;
            let Some(k) = (1..=100).find(|&k| !complete(k as f64 / 100.)) else { return (name, None) };
            let (mut inside, mut outside) = ((k - 1) as f64 / 100., k as f64 / 100.);
            while outside - inside > 1e-11 {
                let middle = (inside + outside) / 2.;
                if complete(middle) { inside = middle } else { outside = middle }
            }
            let start = Instant::now();
            let (d, before) = (Domain::build(&f(outside)), Domain::build(&f(inside)));
            (name, Some((d.guess, d.proof, d.face_count, before.face_count, 500. * start.elapsed().as_secs_f64())))
        })).collect();
        threads.into_iter().map(|t| t.join().unwrap()).collect()
    });
    for (name, result) in &results {
        let &Some((guess, proof, faces, before, ms)) = result else { panic!("{name} has no edge") };
        println!("edge of {name}: {guess:?}, {faces} faces, after a domain with {before}, {ms:.0} ms");
        assert!(proof.is_none() && guess.is_some(), "{name}");
        // Except for the last kind, the traces can still show that it is finite.
        assert!(guess != Some(Guess::GeometricallyFinite) || *name != "free", "{name}");
    }
}

#[test]
fn guesses() {
    let mut seed = 88172645463325252;
    // With each, the guess that is right but says less.
    let groups = [
        ("fibre", fibre(), Guess::DoublyDegenerate, Guess::FullLimitSet),
        ("golden", golden(), Guess::SinglyDegenerate, Guess::PartLimitSet),
    ];
    for (name, g, want, vague) in groups {
        assert_eq!(Domain::build(&g).guess, Some(want), "{name}");
        // By the size of the largest entries: up to about 10, 100, or 1000.
        let (mut count, mut right, mut less, mut wrong) = ([0; 3], [0; 3], [0; 3], vec![]);
        for k in 0..200 {
            let h = scramble(&g, 1 + k % 9, &mut seed);
            let size = h.iter().map(|m| m.orbit_point().0).fold(0.0, f64::max);
            let bin = [1e2, 1e4].iter().filter(|&&s| size >= s).count();
            let d = Domain::build(&h);
            count[bin] += 1;
            right[bin] += (d.guess == Some(want)) as usize;
            let is_vague = |g: Guess| g == vague || g == Guess::GeometricallyInfinite;
            less[bin] += d.guess.is_some_and(is_vague) as usize;
            wrong.extend(d.guess.filter(|&g| g != want && !is_vague(g)));
        }
        println!("{name} guess, by size: {count:?} groups, {right:?} right, {less:?} right but vague, wrong: {wrong:?}");
        assert!(right[0] == count[0] && wrong.is_empty(), "{name}");
    }
}

/// Punctured torus groups with small random traces. When the domain is found, they are
/// geometrically finite, so no ends should look degenerate.
#[test]
fn finite_groups_do_not_look_degenerate() {
    let check = |mut seed: u64| {
        // With a domain, those of them that look degenerate, and proved not discrete.
        let mut counts = [0; 3];
        for _ in 0..250 {
            let mut trace = || c(1.9 + 0.4 * random(&mut seed), 0.6 * random(&mut seed));
            let g = grandma(trace(), trace());
            let d = Domain::build(&g);
            let [a, b] = g.map(|m| Approx::rounded(m.normalized().unwrap()));
            counts[0] += d.complete as usize;
            counts[1] += (d.complete && degenerate_ends(&a, &b) != Some(0)) as usize;
            counts[2] += d.proof.is_some() as usize;
        }
        counts
    };
    let results: Vec<[usize; 3]> = std::thread::scope(|s| {
        let threads: Vec<_> = (1..=6).map(|k| s.spawn(move || check(k * 88172645463325252))).collect();
        threads.into_iter().map(|t| t.join().unwrap()).collect()
    });
    let [found, wrong, proved] = [0, 1, 2].map(|i| results.iter().map(|r| r[i]).sum::<usize>());
    println!("1500 torus groups: {found} with a domain, {wrong} of them look degenerate; {proved} proved indiscrete");
    assert!(found > 500 && wrong == 0);
}

#[test]
fn geometrically_infinite() {
    // How much of the sphere is found to be in the limit set. It should be all of it
    // for the first, but that would take infinitely many faces.
    for (name, g, least) in [("fibre", fibre(), 0.75), ("golden", golden(), 0.15)] {
        let start = Instant::now();
        let d = Domain::build(&g);
        let time = start.elapsed();
        assert!(!d.complete && d.proof.is_none() && !d.outline.is_empty());
        let mut planes: Vec<[u32; 4]> = d.outline.iter().map(|r| r.plane.map(f32::to_bits)).collect();
        planes.dedup();
        let near = spiral(20_000).filter(|&u| limit_distance(&d, u, EPS).0 < PIXEL).count();
        assert!(near as f64 > least * 20_000.0, "{name}");
        println!("{name}: {} faces outlined, {} used, {:?}, {:.1}% within a pixel", planes.len(), d.face_count, time, near as f64 / 200.0);
    }
}

/// The limit set is the circle y = 0, so distances are known exactly.
#[test]
fn fuchsian_distance_is_accurate() {
    for (name, g) in [("sanov", sanov()), ("torus", torus()), ("modular", modular())] {
        let d = Domain::build(&g);
        let (mut worst, mut most, mut total) = (1.0f64, 0, 0);
        // Points a set number of pixels from the circle, all the way round it.
        for k in 0..20_000 {
            let a = k as f64 * 0.000314159;
            for px in [0.0, 0.5, 2.0, 10.0, 80.0] {
                let h = (px * PIXEL).asin();
                let u = [h.cos() * a.cos(), h.sin(), h.cos() * a.sin()];
                let exact = 2.0 * (h / 2.0).sin();
                let (got, steps) = limit_distance(&d, u, EPS);
                assert!(got >= exact - 0.02 * PIXEL, "{name} {px} {got} {exact}");
                if px == 0.0 {
                    assert!(got < 0.15 * PIXEL, "{name}: missed the circle at angle {a}: {} px", got / PIXEL);
                } else {
                    worst = worst.max(got / exact);
                }
                most = most.max(steps);
                total += steps;
            }
        }
        println!("{name}: overestimates by at most {worst:.3}x; steps: mean {:.1}, max {most}", total as f64 / 1e5);
        assert!(worst < 1.6, "{name} {worst}");
    }
}

#[test]
fn whole_sphere_is_covered() {
    let d = Domain::build(&figure_eight());
    let (mut worst, mut most) = (0.0f64, 0);
    for u in spiral(100_000) {
        let (got, steps) = limit_distance(&d, u, EPS);
        worst = worst.max(got);
        most = most.max(steps);
    }
    println!("figure eight: gap at most {:.4} px, max steps {most}", worst / PIXEL);
    assert!(worst < 0.25 * PIXEL);
}

/// Compares with a brute-force cloud of limit points.
#[test]
fn gasket_and_schottky_match_orbit() {
    for (name, g) in [("gasket", gasket()), ("schottky", schottky()), ("quasifuchsian", grandma(c(1.87, 0.1), c(1.87, -0.1)))] {
        let d = Domain::build(&g);
        let mut tree = Tree::default();
        tree.build_by_words(&g, 40, 0.0015, 3_000_000);
        // Images of a limit point under every element found.
        let cloud: Vec<V3> = tree.elements().map(|e| to_sphere(unit(e.apply(g[1].limit_points()[0])))).collect();
        let mut missed = 0;
        for &p in cloud.iter().step_by(cloud.len() / 20_000 + 1) {
            if limit_distance(&d, p, EPS).0 > 0.25 * PIXEL {
                missed += 1;
            }
        }
        let mut ratios: Vec<f64> = vec![];
        for u in spiral(3000) {
            let exact = cloud.iter().map(|&p| dot(sub(p, u), sub(p, u))).fold(9.0, f64::min).sqrt();
            let got = limit_distance(&d, u, EPS).0;
            if exact > 4.0 * PIXEL {
                ratios.push(got / exact);
            }
        }
        ratios.sort_by(f64::total_cmp);
        let q = |f: f64| ratios[(f * (ratios.len() - 1) as f64) as usize];
        println!("{name}: cloud {}, missed {missed}; distance ratio min {:.3} median {:.3} 99% {:.3} max {:.3}", cloud.len(), q(0.), q(0.5), q(0.99), q(1.));
        assert_eq!(missed, 0);
        assert!(q(0.99) < 1.6);
    }
}

/// The outline must lie on the surface of the domain, and each face element must
/// take its face onto the paired one.
#[test]
fn outlines_pair_up() {
    let groups = [
        ("schottky", schottky()),
        ("sanov", sanov()),
        ("torus", torus()),
        ("gasket", gasket()),
        ("figure eight", figure_eight()),
        ("parabolic", parabolic()),
        ("modular", modular()),
        ("order 7", rotations(3.0 / 7.0)),
        ("quasifuchsian", grandma(c(1.87, 0.1), c(1.87, -0.1))),
    ];
    for (name, g) in groups {
        let d = Domain::build(&g);
        let faces = &d.steps[..d.face_count];
        let klein = |p: [f32; 4]| [p[0] as f64, p[1] as f64, p[2] as f64];
        // How far outside the closest face plane a Klein point is.
        let outside = |x: V3| {
            faces.iter().map(|f| {
                let v = [-f.row[1] as f64, -f.row[2] as f64, -f.row[3] as f64];
                (dot(v, x) - (f.row[0] as f64 - 1.0)) / dot(v, v).sqrt()
            }).fold(f64::NEG_INFINITY, f64::max)
        };
        let mut worst = 0.0f64;
        for (i, rim) in d.outline.iter().enumerate() {
            let x = klein(rim.p);
            assert!(dot(x, x) < 1.0 + 1e-6, "{name}");
            // Each outline is closed: a piece starts where the last one ended,
            // or a new face begins.
            let next = &d.outline[(i + 1) % d.outline.len()];
            assert!(next.p == rim.q || next.plane != rim.plane, "{name}");
            let n = klein(rim.plane);
            let face = faces.iter().find(|f| {
                let v = [-f.row[1] as f64, -f.row[2] as f64, -f.row[3] as f64];
                dot(n, v) / dot(v, v).sqrt() > 1.0 - 1e-6 && ((f.row[0] as f64 - 1.0) / dot(v, v).sqrt() - rim.plane[3] as f64).abs() < 1e-5
            });
            let face = face.unwrap_or_else(|| panic!("{name}: outline of an unknown face"));
            let m = M::from_slice(&face.m.map(f64::from));
            // The action on the Klein ball, through Hermitian matrices.
            let star = M([m.0[0].conj(), m.0[2].conj(), m.0[1].conj(), m.0[3].conj()]);
            let h = M([c(1.0 + x[2], 0.), c(x[0], -x[1]), c(x[0], x[1]), c(1.0 - x[2], 0.)]);
            let [p, q, _, s] = m.mul(&h).mul(&star).0;
            let t = p.re + s.re;
            let image = [2.0 * q.re / t, -2.0 * q.im / t, (p.re - s.re) / t];
            worst = worst.max(outside(x).abs()).max(outside(image).abs());
        }
        println!("{name}: {} outline pieces, off the surface by at most {worst:.1e}", d.outline.len());
        assert!(!d.outline.is_empty() && worst < 1e-4, "{name} {worst}");
    }
}

/// Which openings of a polyhedron are unfinished, checked against many more elements.
#[test]
fn openings_are_finished() {
    // Whether u is in an opening, and whether that is unfinished, as the shader does it.
    let look = |d: &Domain, u: V3| -> Option<bool> {
        let mut best = (f64::INFINITY, None);
        for o in &d.openings {
            let [x, y, z, off] = o.plane.map(f64::from);
            let away = dot([x, y, z], u).clamp(-1.0, 1.0).acos() - off.acos();
            if away <= 0.0 {
                return None;
            }
            let [a, b, c, half] = o.arc.map(f64::from);
            let side = sub(u, scale([x, y, z], dot([x, y, z], u)));
            if away < best.0 && dot(side, [a, b, c]) >= half * dot(side, side).sqrt() {
                best = (away, Some(o.unfinished[0] > 0.0));
            }
        }
        best.1
    };
    let groups = [
        ("schottky", schottky().to_vec(), true), ("sanov", sanov().to_vec(), true), ("torus", torus().to_vec(), true),
        ("gasket", gasket().to_vec(), true), ("figure eight", figure_eight().to_vec(), true), ("parabolic", parabolic().to_vec(), true),
        ("modular", modular().to_vec(), true), ("torsion", torsion_and_cusp().to_vec(), true), ("rotation", rotations(1.0 / 5.0).to_vec(), true),
        ("quasifuchsian", grandma(c(1.9, 0.1), c(2.0, 0.1)).to_vec(), true),
        ("fibre", fibre().to_vec(), false), ("golden", golden().to_vec(), false),
    ];
    for (name, g, complete) in groups {
        let d = Domain::build(&g);
        assert!(d.complete == complete, "{name}");
        let start = Instant::now();
        let base = M([0, 1, 2, 3].map(|i| c(d.base[2 * i] as f64, d.base[2 * i + 1] as f64)));
        // The orbit of the base point, by words in the generators.
        let letters: Vec<M> = g.iter().flat_map(|m| [*m, m.inv()]).collect();
        let mut words = vec![(M::ID, 9usize)];
        let mut from = 0;
        for _ in 0..9 {
            let to = words.len();
            for i in from..to {
                for (k, l) in letters.iter().enumerate().filter(|(k, _)| k ^ 1 != words[i].1).collect::<Vec<_>>() {
                    words.push((words[i].0.mul(l), k));
                }
            }
            from = to;
        }
        let orbit: Vec<(f64, V3)> = words.iter().map(|w| base.inv().mul(&w.0).mul(&base).orbit_point()).filter(|p| p.0 > 1.0 + 1e-6).collect();
        let (mut finished, mut unfinished) = (0, 0);
        for u in spiral(20_000) {
            let Some(state) = look(&d, u) else { continue };
            if state {
                unfinished += 1;
                continue;
            }
            finished += 1;
            // It isn't in the domain if another point of the orbit is closer.
            assert!(orbit.iter().all(|(t, v)| t - dot(*v, u) > 1.0 - 1e-4), "{name}: {u:?}");
        }
        assert!(complete == d.cuts.is_empty(), "{name}");
        println!("{name}: {} cuts, {finished} points in finished openings, {unfinished} in unfinished ones, {} arcs, {:?}", d.cuts.len(), d.openings.len(), start.elapsed());
        assert!((unfinished > 0) != complete, "{name}");
    }
}

#[test]
fn tree_counts() {
    let mut t = Tree::default();
    // A free group has 4·3^(d-1) elements at distance d.
    t.build_by_words(&schottky(), 7, 0.0, usize::MAX);
    assert_eq!(t.gpu_vertices.len(), 1 + 2 * (3usize.pow(7) - 1));
    assert_eq!(t.gpu_edges.len(), t.gpu_vertices.len() - 1);
    // ℤ² has 4d elements at distance d.
    t.build_by_words(&parabolic(), 20, 0.0, usize::MAX);
    assert_eq!(t.gpu_vertices.len(), 1 + 2 * 20 * 21);
    for (name, g) in [("schottky", schottky()), ("sanov", sanov()), ("torus", torus()), ("gasket", gasket()), ("figure eight", figure_eight())] {
        for (depth, size) in [(10, 0.015), (14, 0.015), (14, 0.004), (20, 0.004)] {
            t.build_by_words(&g, depth, size, 600_000);
            let start = Instant::now();
            t.build_by_words(&g, depth, size, 600_000);
            println!("{name:14} depth {depth} size {size} vertices {:7} edges {:7} {:?}", t.gpu_vertices.len(), t.gpu_edges.len(), start.elapsed());
        }
    }
}

/// How long an edge is in the ball, by its start and end.
fn size_in_ball(ends: [&M; 2]) -> f64 {
    let [a, b] = ends.map(|m| {
        let (t, v) = m.orbit_point();
        scale(v, 1.0 / (t + 1.0))
    });
    let v = sub(a, b);
    dot(v, v).sqrt()
}

/// The search finds every edge that is long enough, whichever generators a group has.
#[test]
fn no_branches_are_missed() {
    let mut seed = 88172645463325252;
    let groups = [
        ("schottky", schottky()), ("sanov", sanov()), ("torus", torus()), ("gasket", gasket()), ("figure eight", figure_eight()),
        ("modular", modular()), ("torsion cusp", torsion_and_cusp()), ("parabolic", parabolic()), ("order 5", rotations(1.0 / 5.0)),
        ("quasifuchsian", grandma(c(1.87, 0.1), c(1.87, -0.1))), ("fibre", fibre()), ("golden", golden()),
    ];
    for (name, g) in groups {
        let g = g.map(|m| m.normalized().unwrap());
        let a5b = [g[0], (0..5).fold(g[1], |m, _| g[0].mul(&m))];
        for (kind, g) in [("", g), ("a⁵b", a5b), ("scrambled", scramble(&g, 4, &mut seed))] {
            let size = if name == "figure eight" { 0.02 } else { 0.005 };
            let time = Instant::now();
            let d = Domain::build(&g);
            let found_domain = time.elapsed();
            let faces: Vec<Vec<u8>> = d.face_words().map(|w| w.to_vec()).collect();
            let mut tree = Tree::default();
            let time = Instant::now();
            tree.build(&g, &faces, size, 600_000);
            let time = time.elapsed();
            // The ends of each edge, going the way of the generator itself.
            let edges = |t: &Tree| -> Vec<(u32, [M; 2])> {
                let at: Vec<M> = t.elements().collect();
                let ends = |&[v, w]: &[u32; 2]| (t.gens[(w >> 28) as usize].label, [at[v as usize], at[(w & 0x0fffffff) as usize]]);
                t.edges().iter().map(ends).map(|(label, [a, b])| (label / 2, if label % 2 == 1 { [b, a] } else { [a, b] })).collect()
            };
            let key = |(k, ends): &(u32, [M; 2])| {
                // The middle, as that doesn't depend on the way, with room for rounding.
                let points = ends.map(|m| { let (t, v) = m.orbit_point(); scale(v, 1.0 / (t + 1.0)) });
                (*k, [0, 1, 2].map(|i| ((points[0][i] + points[1][i]) * 1e5).round() as i64))
            };
            let mut have = std::collections::HashSet::new();
            for e in edges(&tree) {
                let (k, at) = key(&e);
                for i in 0..27 {
                    have.insert((k, [at[0] + i % 3 - 1, at[1] + i / 3 % 3 - 1, at[2] + i / 9 - 1]));
                }
            }
            // Going a lot further by words finds branches that come back.
            let mut words = Tree::default();
            words.build_by_words(&g, 30, size / 20.0, 600_000);
            let mut most: f64 = 0.0;
            let (mut missed, mut all) = (0, 0);
            for e in edges(&words) {
                let long = size_in_ball([&e.1[0], &e.1[1]]);
                if long > 1.001 * size {
                    all += 1;
                    if !have.contains(&key(&e)) {
                        missed += 1;
                        most = most.max(long);
                    }
                }
            }
            let mut guess = Tree::default();
            guess.build(&g, &[], size, 600_000);
            println!(
                "tree {name:13} {kind:9} {:6} vertices {:6} edges, {time:9.1?}, domain {found_domain:9.1?} {:3} faces, without {:6} edges{} | by words {all:6}, missed {missed}, longest {most:.4}",
                tree.gpu_vertices.len(), tree.edges().len(), faces.len(), guess.edges().len(), if tree.truncated { " (limit)" } else { "" },
            );
            assert!(missed == 0 || !d.complete, "{name} {kind}");
        }
    }
}

/// Without a domain, the search has to tell by itself whether to follow words. Otherwise a group that isn't
/// discrete would be a clump of vertices in the middle.
#[test]
fn only_indiscrete_groups_follow_words() {
    let by_words = |g: &[M; 2], most: usize| {
        let time = Instant::now();
        let mut tree = Tree::default();
        tree.build(g, &[], 0.005, most);
        let time = time.elapsed().as_secs_f64();
        let mut words = Tree::default();
        words.build_by_words(g, h3_core::tree::DEPTH, 0.005, most);
        (tree.edges() == words.edges(), tree.edges().len(), tree.truncated, time)
    };
    let mut seed = 88172645463325252;
    for (name, g) in [
        ("schottky", schottky()), ("sanov", sanov()), ("gasket", gasket()), ("figure eight", figure_eight()), ("modular", modular()),
        ("torsion cusp", torsion_and_cusp()), ("quasifuchsian", grandma(c(1.87, 0.1), c(1.87, -0.1))), ("fibre", fibre()), ("golden", golden()),
    ] {
        let g = g.map(|m| m.normalized().unwrap());
        let a5b = [g[0], (0..5).fold(g[1], |m, _| g[0].mul(&m))];
        for (kind, g) in [("", g), ("a⁵b", a5b), ("scrambled", scramble(&g, 6, &mut seed))] {
            let [first, whole] = [100_000, 600_000].map(|most| by_words(&g, most));
            println!("words? {name:13} {kind:9} first {first:?}, whole {whole:?}");
            assert!(!whole.0, "{name} {kind}");
            // If the first one gave up, it has to say that there is more to find.
            assert!(!first.0 || first.2, "{name} {kind}");
        }
    }
    // Riley's groups, inside the edge of the discrete ones.
    let mut random = || {
        seed ^= seed << 13;
        seed ^= seed >> 7;
        seed ^= seed << 17;
        (seed >> 11) as f64 / (1u64 << 53) as f64
    };
    let (mut proved, mut missed, mut worst): (u32, u32, f64) = (0, 0, 0.0);
    for _ in 0..150 {
        let g = [m([r(1.), r(1.), r(0.), r(1.)]), m([r(1.), r(0.), (2.0 * random(), 1.5 * random()), r(1.)])];
        if Domain::build(&g).proof.is_none() {
            continue;
        }
        let (words, edges, truncated, time) = by_words(&g, 100_000);
        proved += 1;
        worst = worst.max(time);
        if !words {
            missed += 1;
            println!("words? no for {:?}, {edges} edges, truncated {truncated}", g[1].0[2]);
        }
    }
    println!("words? {proved} proved indiscrete, {missed} of them not noticed; slowest {:.0} ms", 1e3 * worst);
}

/// Moving a tree puts it where a new search does, except for what the search leaves out or adds.
#[test]
fn moved_trees_match_new_ones() {
    // Its translations commute whatever the first entry is, so it has relations that stay.
    let elementary = |z: C| [M([z, c(0.0, -1.0), c(0.0, 0.0), c(1.0, 0.0)]), M([c(1.0, 0.0), c(2.0, 0.0), c(0.0, 0.0), c(1.0, 0.0)])];
    // These relations break as soon as anything changes.
    let cusp = |z: C| [figure_eight()[0], M([c(1.0, 0.0), c(0.0, 0.0), figure_eight()[1].0[2] + z, c(1.0, 0.0)])];
    let start = c(1.5423960883496548, 0.8824890417986753);
    let cases = [
        ("elementary", elementary(start), elementary(start + c(0.01, -0.02)), true),
        ("free", schottky(), [schottky()[0], M([schottky()[1].0[0] + c(0.0, 0.01), schottky()[1].0[1], schottky()[1].0[2], schottky()[1].0[3]])], true),
        ("figure eight", cusp(c(0.0, 0.0)), cusp(c(0.02, 0.01)), false),
    ];
    for (name, before, after, keeps) in cases {
        let mut moved = Tree::default();
        moved.build(&before, &[], 0.005, 600_000);
        let found = moved.gpu_edges.clone();
        let time = Instant::now();
        let fits = moved.move_to(&after).is_some();
        let time = time.elapsed();
        println!("moved {name}: {fits}, {} of {} edges could break", moved.edges().len(), found.len());
        // It says so if most of it has fallen apart.
        assert!(fits || !keeps, "{name}");
        if !fits {
            continue;
        }
        let mut new = Tree::default();
        let search = Instant::now();
        new.build(&after, &[], 0.005, 600_000);
        let search = search.elapsed();
        println!("moved {name:12} {:6} vertices, {:6} of {:6} edges fit, {time:?} against {search:?}", moved.gpu_vertices.len(), moved.edges().len(), found.len());
        assert_eq!(moved.edges().len() == found.len(), keeps, "{name}");

        // Every edge left is as long as its generator.
        let at = |i: u32| {
            let v = moved.gpu_vertices[i as usize];
            let v = [v[0] as f64, v[1] as f64, v[2] as f64];
            ((1.0 + dot(v, v)).sqrt(), v)
        };
        for [v, w] in moved.edges() {
            let ((s, a), (t, b)) = (at(*v), at(w & 0x0fffffff));
            let cosh = moved.gens[(w >> 28) as usize].length.cosh();
            // The positions are rounded to single precision.
            assert!((s * t - dot(a, b) - cosh).abs() < 1e-5 * s * t, "{name}");
        }

        // The vertices near the middle are in the same places.
        let near = |t: &Tree| {
            let mut points: Vec<V3> = t.elements().map(|m| m.orbit_point()).filter(|p| p.0 < 6.0).map(|p| p.1).collect();
            points.sort_by(|a, b| a.partial_cmp(b).unwrap());
            points
        };
        let (a, b) = (near(&moved), near(&new));
        let missing = |a: &[V3], b: &[V3]| a.iter().filter(|p| !b.iter().any(|q| dot(sub(**p, *q), sub(**p, *q)) < 1e-10)).count();
        if keeps {
            println!("  near the middle: {} and {}, missing {} and {}", a.len(), b.len(), missing(&a, &b), missing(&b, &a));
        }
        // It only has words that the search could find.
        if name == "free" {
            assert_eq!((missing(&a, &b), missing(&b, &a)), (0, 0), "{name}");
        }

        // Moving it back gives the same tree.
        assert!(moved.move_to(&before).is_some());
        assert_eq!(moved.edges(), found, "{name}");
    }
    // Different generators don't fit.
    let mut tree = Tree::default();
    tree.build_by_words(&schottky(), 5, 0.0, 10_000);
    assert_eq!(tree.move_to(&[schottky()[0], M::ID]), None);
    assert_eq!(tree.move_to(&[schottky()[0]]), None);
}

/// The places drawn as unfinished should be there exactly when the group is said to look geometrically
/// infinite.
#[test]
fn walls_match_the_guess() {
    let riley = |x: f64, y: f64| [m([r(1.), r(1.), r(0.), r(1.)]), m([r(1.), r(0.), (x, y), r(1.)])];
    let maskit = |x: f64, y: f64| [M([c(0., -1.) * c(x, y), c(0., -1.), c(0., -1.), c(0., 0.)]), m([r(1.), r(2.), r(0.), r(1.)])];
    let check = |g: [M; 2]| {
        let d = Domain::build(&g);
        let walls = !d.cuts.is_empty() || d.openings.iter().any(|o| o.unfinished[0] > 0.);
        let infinite = d.guess.is_some_and(Guess::is_infinite);
        assert_eq!(walls, infinite, "{g:?}");
        assert!(!(d.complete && infinite));
        (d.complete, infinite, d.guess == Some(Guess::GeometricallyFinite))
    };
    assert!(check(fibre()).1 && check(golden()).1);
    let mut paths: Vec<Box<dyn Fn(f64) -> [M; 2] + Send + Sync>> = vec![];
    for k in 0..8 {
        paths.push(Box::new(move |t| riley(0.13 + 0.434 * k as f64, -4. + 4. * t)));
        paths.push(Box::new(move |t| maskit(0.03 + 0.122 * k as f64, 3. - 2. * t)));
    }
    let results: Vec<[usize; 2]> = std::thread::scope(|s| {
        let threads: Vec<_> = paths.iter().map(|f| s.spawn(move || {
            let Some(k) = (1..=50).find(|&k| !check(f(k as f64 / 50.)).0) else { return [0; 2] };
            let (mut inside, mut outside) = ((k - 1) as f64 / 50., k as f64 / 50.);
            let mut counts = [0; 2];
            while outside - inside > 1e-11 {
                let middle = (inside + outside) / 2.;
                let (complete, infinite, finite) = check(f(middle));
                counts = [counts[0] + infinite as usize, counts[1] + finite as usize];
                if complete { inside = middle } else { outside = middle }
            }
            for step in [1e-11, 1e-10, 1e-9, 1e-8] {
                let (_, infinite, finite) = check(f(outside + step));
                counts = [counts[0] + infinite as usize, counts[1] + finite as usize];
            }
            counts
        })).collect();
        threads.into_iter().map(|t| t.join().unwrap()).collect()
    });
    let [infinite, finite] = [0, 1].map(|i| results.iter().map(|r| r[i]).sum::<usize>());
    println!("near the edge, {infinite} look infinite and {finite} look finite without a domain");
    assert!(infinite > 0 && finite > 0);
}

/// Groups generated by two parabolics, at points of the edge of Riley's slice that were found by following the
/// curves p/q towards an irrational slope: 1/√2 and the golden ratio.
#[test]
fn one_degenerate_end() {
    let riley = |x: f64, y: f64| [m([r(1.), r(1.), r(0.), r(1.)]), m([r(1.), r(0.), (x, y), r(1.)])];
    let mut seed = 88172645463325252;
    for (name, x, y) in [("1/√2", 1.7399097943295037, 0.9107339852781013), ("golden", 0.94422554143173, 1.2877409786530003)] {
        // The mirror images are on the edge too.
        for g in [riley(x, y), riley(x, -y), riley(-x, y)] {
            assert_eq!(Domain::build(&g).guess, Some(Guess::OneDegenerateEnd), "{name}");
        }
        // By the size of the largest entries: up to about 10, 100, or 1000. The rest say less, or nothing.
        let (mut count, mut right, mut less, mut wrong) = ([0; 3], [0; 3], [0; 3], vec![]);
        for k in 0..100 {
            let h = scramble(&riley(x, y), 1 + k % 9, &mut seed);
            let size = h.iter().map(|m| m.orbit_point().0).fold(0.0, f64::max);
            let bin = [1e2, 1e4].iter().filter(|&&s| size >= s).count();
            let d = Domain::build(&h);
            count[bin] += 1;
            right[bin] += (d.guess == Some(Guess::OneDegenerateEnd)) as usize;
            let is_vague = |g: Guess| [Guess::FullLimitSet, Guess::GeometricallyInfinite].contains(&g);
            less[bin] += d.guess.is_some_and(is_vague) as usize;
            wrong.extend(d.guess.filter(|&g| g != Guess::OneDegenerateEnd && !is_vague(g)));
        }
        println!("one end {name}, by size: {count:?} groups, {right:?} right, {less:?} right but vague, wrong: {wrong:?}");
        assert!(right[0] == count[0] && wrong.is_empty(), "{name}");
    }
    // Where there is a domain, the end isn't degenerate. Close to the edge the traces can't tell.
    let (mut finite, mut unclear) = (0, 0);
    for _ in 0..400 {
        let g = riley(4.5 * random(&mut seed), 2.2 * random(&mut seed));
        if Domain::build(&g).complete {
            let [a, b] = g.map(Approx::rounded);
            match has_degenerate_end(&a, &b) {
                Some(degenerate) => {
                    assert!(!degenerate, "{g:?}");
                    finite += 1;
                }
                None => unclear += 1,
            }
        }
    }
    println!("two parabolics with a domain: {finite} look finite, {unclear} unclear");
    assert!(finite > 100);
}

/// The places that would be cut next can't be close to the base point, as nothing in a discrete group moves it that
/// little. With rounding error, the identity could seem to.
#[test]
fn cuts_are_not_rounding_error() {
    let maskit = |x: f64, y: f64| [m([(y, -x), (0., -1.), (0., -1.), r(0.)]), m([r(1.), r(2.), r(0.), r(1.)])];
    let nearest = |g: &[M; 2]| {
        let d = Domain::build(g);
        let nearest = d.cuts.iter().map(|c| c[3]).fold(1.0, f32::min);
        (nearest, d.cuts.len(), d.guess)
    };
    let (offset, count, guess) = nearest(&maskit(1.38, 1.641885));
    println!("cuts of 1.641885-1.38i: {count}, nearest {offset}");
    assert!(guess == Some(Guess::SinglyDegenerate) && count > 0 && offset > 0.3);
    let paths: Vec<_> = (0..16).map(|k| 0.03 + 0.0613 * k as f64).collect();
    let results: Vec<Vec<f32>> = std::thread::scope(|s| {
        let threads: Vec<_> = paths.iter().map(|&x| s.spawn(move || {
            let complete = |t: f64| Domain::build(&maskit(x, t)).complete;
            let k = (1..=60).find(|&k| !complete(3. - k as f64 / 30.)).unwrap();
            let (mut inside, mut outside) = (3. - (k - 1) as f64 / 30., 3. - k as f64 / 30.);
            let mut out = vec![];
            while inside - outside > 1e-11 {
                let middle = (inside + outside) / 2.;
                let d = Domain::build(&maskit(x, middle));
                out.extend(d.cuts.iter().map(|c| c[3]).reduce(f32::min));
                if d.complete { inside = middle } else { outside = middle }
            }
            out
        })).collect();
        threads.into_iter().map(|t| t.join().unwrap()).collect()
    });
    let all: Vec<f32> = results.concat();
    let least = all.iter().copied().fold(1.0, f32::min);
    println!("nearest cut of {} groups near the edge: {least}", all.len());
    assert!(all.len() > 10 && least > 0.1);
}

/// Pinching ends at a group with as many cusps as there can be, and it has a domain nearly all the way.
#[test]
fn pinching() {
    let cusps = |d: &Domain| -> usize {
        let details = &d.class.as_ref().unwrap().details;
        details.iter().find(|x| x.0 == "Cusps").map_or(0, |x| x.1.parse().unwrap_or(0))
    };
    let mut seed = 5;
    let turn = |n: f64| m([((PI / n).cos(), (PI / n).sin()), r(0.), r(0.), ((PI / n).cos(), -(PI / n).sin())]);
    // This pairs circles of radius 1 at 3 ± 2i, which fit between the sides of a sector for either.
    let lox = m([(3., 2.), r(-14.), r(1.), (-3., 2.)]);
    let one = m([r(1.5), r(0.5), r(1.), r(1.)]);
    // With the cusps before and after, or the same if there is nothing to pinch.
    let cases: Vec<(&str, Vec<M>, usize, usize)> = vec![
        ("schottky", schottky().to_vec(), 0, 3),
        ("schottky, real", vec![m([r(2.), r(3.), r(1.), r(2.)]), m([r(5.), r(24.), r(1.), r(5.)])], 0, 3),
        ("schottky, scrambled", scramble(&schottky(), 6, &mut seed).to_vec(), 0, 3),
        ("schottky, scaled", schottky().map(|g| M(g.0.map(|z| z * c(0.7, 1.1)))).to_vec(), 0, 3),
        ("sanov", sanov().to_vec(), 3, 3),
        ("torus", torus().to_vec(), 1, 3),
        ("two cusps", vec![m([r(1.), r(3.), r(0.), r(1.)]), m([r(1.), r(0.), r(3.), r(1.)])], 2, 3),
        ("quasifuchsian", grandma(c(1.87, 0.1), c(1.87, -0.1)).to_vec(), 1, 3),
        ("quasifuchsian 2", grandma(c(2.2, 0.0), c(2.4, 0.3)).to_vec(), 1, 3),
        ("cusped", grandma(c(2., 0.), c(2.2, 0.3)).to_vec(), 2, 3),
        ("gasket", gasket().to_vec(), 3, 3),
        ("figure eight", figure_eight().to_vec(), 1, 1),
        ("modular", modular().to_vec(), 1, 1),
        ("torsion + cusp", torsion_and_cusp().to_vec(), 1, 1),
        ("half turn", vec![turn(2.0), lox], 0, 2),
        ("order 3", vec![turn(3.0), lox], 0, 2),
        ("parabolic", parabolic().to_vec(), 0, 0),
    ];
    std::thread::scope(|s| {
        for (name, g, from, to) in &cases {
            s.spawn(move || {
                let before = Domain::build(g);
                assert!(before.complete && cusps(&before) == *from, "{name} starts with {} cusps", cusps(&before));
                let path = run(Action::Pinch, g);
                if from == to {
                    assert!(path.is_empty(), "{name} has nothing to pinch");
                    return;
                }
                assert!(!path.is_empty(), "{name} can't be pinched");
                assert!(path[0].iter().zip(g).all(|(a, b)| a.0 == b.0), "{name} starts somewhere else");
                let end = Domain::build(path.last().unwrap());
                assert!(end.complete && cusps(&end) == *to, "{name} ends with {} cusps", cusps(&end));
                let most = path.windows(2).flat_map(|w| w[0].iter().zip(&w[1]).map(|(a, b)| a.distance(b)).collect::<Vec<_>>()).fold(0.0, f64::max);
                assert!(most < 0.1, "{name} jumps by {most}");
                let missing = path.iter().skip(1).step_by(7).filter(|g| !Domain::build(g).complete).count();
                assert!(missing <= 2, "{name} has no domain {missing} times");
            });
        }
    });
    // One generator, with or without another that does nothing.
    for g in [vec![one], vec![one, M::ID], vec![M::ID, one], vec![one, one.inv()]] {
        let path = run(Action::Pinch, &g);
        let end = path.last().unwrap();
        assert!(end.iter().all(|m| m.disc().norm_sq() < 1e-24));
        assert_eq!(Domain::build(end).class.unwrap().details[0].1, "ℤ, parabolic");
    }
}

/// Scrambled generators come back about as short as they were, and generate the same group. This is if rounding
/// error doesn't hide what the group is already.
#[test]
fn simplifying() {
    let long = |g: &[M]| g.iter().map(|m| m.orbit_point().0.acosh()).sum::<f64>();
    let groups = [("schottky", schottky()), ("sanov", sanov()), ("torus", torus()), ("gasket", gasket()), ("figure eight", figure_eight()), ("modular", modular()), ("fibre", fibre())];
    std::thread::scope(|s| {
        for (name, g) in groups {
            s.spawn(move || {
                let mut seed = 99;
                let plain = run(Action::Simplify, &g).pop().unwrap_or(g.to_vec());
                let known = |d: &Domain| (d.class.clone(), d.guess, d.imprecise);
                let class = known(&Domain::build(&g));
                let (mut worst, mut shortest, mut count) = (0.0f64, 0, 0);
                for k in 0..40 {
                    let h = scramble(&g, 1 + k % 10, &mut seed);
                    let path = run(Action::Simplify, &h);
                    if known(&Domain::build(&h)) != class {
                        continue;
                    }
                    count += 1;
                    let end = path.last().cloned().unwrap_or(h.to_vec());
                    assert!(long(&end) <= long(&h) * (1.0 + 1e-9));
                    let ratio = long(&end) / long(&plain);
                    worst = worst.max(ratio);
                    shortest += (ratio < 1.01) as usize;
                    assert_eq!(known(&Domain::build(&end)), class, "{name} is a different group");
                }
                println!("simplify {name:14} {shortest} of {count} as short as they were, at most {worst:.3} times as long");
                // With relations, there are a few other pairs where neither makes the other shorter.
                assert!(count >= 20 && shortest as f64 >= 0.95 * count as f64, "{name}");
            });
        }
    });
    // One that isn't needed, which leaves the other alone.
    let one = m([r(1.5), r(0.5), r(1.), r(1.)]);
    let end = run(Action::Simplify, &[one, one.mul(&one)]).pop().unwrap();
    assert!(end[0].same(&one, 1e-12) && end[1].is_identity(1e-12));
}

/// Dropping ends at a group that looks geometrically infinite, with a domain nearly all the way there.
#[test]
fn dropping() {
    let turn = m([((PI / 3.0).cos(), (PI / 3.0).sin()), r(0.), r(0.), ((PI / 3.0).cos(), -(PI / 3.0).sin())]);
    let lox = m([(3., 2.), r(-14.), r(1.), (-3., 2.)]);
    let riley = |z: (f64, f64)| vec![m([r(1.), r(1.), r(0.), r(1.)]), m([r(1.), r(0.), z, r(1.)])];
    let double = |g: Vec<M>| g.iter().map(|g| M(g.0.map(|z| z.scale(2.0)))).collect::<Vec<M>>();
    let cases: Vec<(&str, Vec<M>, bool)> = vec![
        ("schottky", schottky().to_vec(), true),
        ("torus", torus().to_vec(), true),
        ("torus, doubled", double(torus().to_vec()), true),
        ("quasifuchsian", grandma(c(1.87, 0.1), c(1.87, -0.1)).to_vec(), true),
        ("quasifuchsian 2", grandma(c(2.2, 0.0), c(2.4, 0.3)).to_vec(), true),
        ("cusped", grandma(c(2., 0.), c(2.2, 0.3)).to_vec(), true),
        ("riley", riley((3., 1.)), true),
        ("riley 2", riley((0., 3.)), true),
        ("riley, real", riley((5., 0.)), true),
        ("order 3", vec![turn, lox], true),
        ("sanov", sanov().to_vec(), false),
        ("gasket", gasket().to_vec(), false),
        ("figure eight", figure_eight().to_vec(), false),
        ("modular", modular().to_vec(), false),
        ("fibre", fibre().to_vec(), false),
        ("one", vec![lox], false),
    ];
    std::thread::scope(|s| {
        for (name, g, works) in &cases {
            s.spawn(move || {
                let start = Instant::now();
                let path = run(Action::Drop, g);
                let time = start.elapsed();
                let missing = path.iter().step_by(9).filter(|g| !Domain::build(g).complete).count();
                let step = path.windows(2).flat_map(|w| w[0].iter().zip(&w[1]).map(|(a, b)| a.distance(b)).collect::<Vec<_>>()).fold(0.0, f64::max);
                let end = path.last().map(|g| Domain::build(g));
                println!("drop {name:16} {:5} wanted {works:5} {:?} step {step:.3} unfinished {missing} {time:.0?}", !path.is_empty(), end.as_ref().map(|d| (d.guess, d.complete, d.face_count)));
                assert_eq!(!path.is_empty(), *works, "{name}");
                assert!(end.is_none_or(|d| d.guess.is_some_and(|g| g.is_infinite())), "{name} doesn't look geometrically infinite");
                assert!(missing <= 4, "{name} has no domain {missing} times");
            });
        }
    });
}

/// Moves one entry to the edge of where the group is discrete, going through the edges of a grid from the closest.
#[test]
fn moving_to_the_edge() {
    let riley = |z: C| [m([r(1.), r(1.), r(0.), r(1.)]), m([r(1.), r(0.), (z.re, z.im), r(1.)])];
    let cases: Vec<(&str, [M; 2], usize, bool)> = vec![
        ("figure eight", figure_eight(), 6, true),
        ("riley", riley(c(2.5, 1.5)), 6, true),
        ("riley, inside", riley(c(0.3, 0.4)), 6, true),
        ("schottky", schottky(), 0, true),
        ("schottky, b", schottky(), 5, true),
        ("torus", torus(), 7, true),
        ("sanov", sanov(), 1, true),
        ("golden", golden(), 0, true),
        // Loxodromic, whatever the entry is.
        ("one", [m([(3., 2.), r(-14.), r(1.), (-3., 2.)]), M::ID], 0, false),
    ];
    const N: usize = 64;
    std::thread::scope(|s| {
        for (name, g, entry, works) in &cases {
            s.spawn(move || {
                let from = g[entry / 4].0[entry % 4];
                let place = |i: usize| c(6.0 * (i % (N + 1)) as f64 / N as f64 - 3.0, 3.0 - 6.0 * (i / (N + 1)) as f64 / N as f64);
                let with = |z: C| {
                    let mut out = *g;
                    out[entry / 4].0[entry % 4] = z;
                    out
                };
                let grid: Vec<bool> = (0..(N + 1) * (N + 1)).map(|i| Domain::finishes(&with(place(i)))).collect();
                let mut edges = vec![];
                for i in 0..grid.len() {
                    for (j, fits) in [(i + 1, i % (N + 1) < N), (i + N + 1, i / (N + 1) < N)] {
                        if fits && grid[i] != grid[j] {
                            let distance = ((place(i) + place(j)).scale(0.5) - from).norm_sq().sqrt();
                            edges.push((distance, if grid[i] { (i, j) } else { (j, i) }));
                        }
                    }
                }
                edges.sort_by(|a, b| a.0.total_cmp(&b.0));
                let start = Instant::now();
                let (mut cusps, mut nothing) = (0, 0);
                let found = edges.iter().take(100).find_map(|&(_, (i, j))| match land(&with(place(i)), *entry, place(j), false) {
                    Crossing::Infinite(z) => Some(z),
                    Crossing::Cusp => { cusps += 1; None }
                    Crossing::Nothing => { nothing += 1; None }
                });
                let time = start.elapsed();
                let end = found.map(|z| Domain::build(&with(z)));
                println!("edge {name:14} {} edges, closest {:.3}, moved {:.3} to {found:?}, after {cusps} cusps and {nothing} others, {time:.0?}, {:?}", edges.len(), edges.first().map_or(0.0, |e| e.0),
                    found.map_or(0.0, |z| (z - from).norm_sq().sqrt()), end.as_ref().map(|d| (d.guess, d.face_count)));
                assert_eq!(found.is_some(), *works, "{name}");
                assert!(end.is_none_or(|d| !d.complete && d.guess.is_some_and(|g| g.is_infinite())), "{name} doesn't look geometrically infinite");
            });
        }
    });
}

/// The marks are what is left when the edges of one of the matrices are taken away.
#[test]
fn hidden_branches() {
    for (name, g) in [("schottky", schottky()), ("figure eight", figure_eight()), ("parabolic", parabolic()), ("modular", modular()), ("torsion cusp", torsion_and_cusp())] {
        let mut tree = Tree::default();
        tree.build(&g, &[], 0.005, 600_000);
        let marks: Vec<u32> = tree.gpu_vertices.iter().map(|v| v[3] as u32).collect();
        assert!(marks.iter().all(|m| m & 8 != 0) && marks[0] == 15, "{name}");
        assert!(marks[1..].iter().all(|m| m & 4 == 0), "{name}");
        for k in 0..2 {
            let mut reached = vec![false; marks.len()];
            reached[0] = true;
            loop {
                let before = reached.iter().filter(|&&r| r).count();
                for &[v, w] in &tree.gpu_edges {
                    let (v, end) = (v as usize, (w & 0x0fffffff) as usize);
                    if tree.gens[(w >> 28) as usize].label / 2 == k && (reached[v] || reached[end]) {
                        (reached[v], reached[end]) = (true, true);
                    }
                }
                if before == reached.iter().filter(|&&r| r).count() {
                    break;
                }
            }
            let count = reached.iter().filter(|&&r| r).count();
            println!("hidden {name:12} {count} of {} left with only matrix {k}", marks.len());
            assert!(count > 1 || g[k as usize].orbit_point().0 < 1.0 + 1e-9, "{name}");
            for (i, &r) in reached.iter().enumerate() {
                assert_eq!(r, marks[i] >> k & 1 == 1, "{name} vertex {i} with only matrix {k}");
            }
        }
    }
}

/// An isometry that fixes the origin has edges of no length, but the graph goes on past them.
#[test]
fn graph_goes_on_past_short_edges() {
    let near = m([r(1.), r(0.03), r(0.), r(1.)]);
    for (name, g) in [("modular", modular()), ("near the identity", [near, schottky()[0]])] {
        let mut tree = Tree::default();
        tree.build(&g, &[], 0.005, 600_000);
        let mut all = Tree::default();
        all.build_by_words(&g, 8, 0.0, 600_000);
        println!("short edges {name}: {} of {} vertices", tree.gpu_vertices.len(), all.gpu_vertices.len());
        assert!(tree.gpu_vertices.len() > 100, "{name}");
        // Whatever is left out is small.
        for v in &all.gpu_vertices {
            let at = [v[0], v[1], v[2]];
            let t = (1.0 + at.iter().map(|x| x * x).sum::<f32>()).sqrt();
            let close = |w: &[f32; 4]| (0..3).all(|i| (w[i] - at[i]).abs() < 1e-3 * t);
            assert!(t > 20.0 || tree.gpu_vertices.iter().any(close), "{name}: {at:?}");
        }
    }
}

/// The limit set of a Fuchsian group is a circle, with a surface on each side of it. They get close together
/// near a cusp, but the sky there still has to be the color of the right one.
#[test]
fn sky_by_a_cusp() {
    let pinched = [
        m([(1.0457593057035472, -0.512686410752638), (1.6271508443051015, -0.10166637049000966), (0.1578102149066531, 0.03869883326809388), (0.9542254155648937, 0.5126135601961059)]),
        m([(0.9707023508243815, 0.12922076118118064), (0.006828814059430641, 0.0028432926743311463), (2.370278866462003, 0.1218403494965198), (1.029295197842593, -0.12922107989979148)]),
    ];
    // What is pinched isn't quite parabolic, so its fixed points, and the circle, are a little out.
    for (name, g, exact) in [("sanov", sanov(), 1e-6), ("torus", torus(), 1e-6), ("pinched", pinched, 5e-3)] {
        let d = Domain::build(&g);
        let inside = Inside::build(&d, &g);
        assert_eq!(inside.sky.len(), d.openings.len(), "{name}");
        // The circle goes through these, as seen from the middle of the domain.
        let base = M::from_slice(&d.base.map(f64::from));
        let fixed = |m: M| to_sphere(unit(base.inv().mul(&m).mul(&base).limit_points()[0]));
        let [p, q, r] = [fixed(g[0]), fixed(g[1]), fixed(g[0].mul(&g[1]).mul(&g[0]))];
        let normal = unit_vector(cross(sub(q, p), sub(r, p)));
        let height = dot(normal, p);
        let mut found = [vec![], vec![]];
        let mut check = |v: V3| {
            let side = dot(normal, v) - height;
            let in_sky = d.openings.iter().all(|o| dot(space(o.plane.map(f64::from)), v) < o.plane[3] as f64 - 1e-7);
            if in_sky && side.abs() > exact {
                found[(side > 0.0) as usize].push(inside.sky[nearest_arc(&d.openings, v).unwrap()]);
            }
        };
        spiral(20_000).into_iter().for_each(&mut check);
        let everywhere: Vec<V3> = spiral(2000).into_iter().collect();
        for o in d.openings.iter().filter(|o| o.arc[3] <= 1.0) {
            // Around both ends of each arc, closer and closer.
            let (n, a) = (space(o.plane.map(f64::from)), space(o.arc.map(f64::from)));
            let (off, extent) = (o.plane[3] as f64, o.arc[3] as f64);
            for s in [-1.0, 1.0] {
                let across = scale(cross(n, a), s * (1.0 - extent * extent).max(0.0).sqrt());
                let end: V3 = std::array::from_fn(|i| off * n[i] + (1.0 - off * off).sqrt() * (extent * a[i] + across[i]));
                for e in [0.1, 0.03, 0.01, 0.003, 0.001] {
                    everywhere.iter().for_each(|w| check(unit_vector(std::array::from_fn(|i| end[i] + e * w[i]))));
                }
            }
        }
        println!("sky {name}: {} and {} places", found[0].len(), found[1].len());
        for side in &found {
            assert!(side.len() > 1000 && side.iter().all(|x| *x == side[0]), "{name}");
        }
        assert_ne!(found[0][0], found[1][0], "{name}");
    }
}
