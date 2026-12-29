//! Checks on the app's example groups, whose limit sets are known.

use h3_core::{discrete::{find_proof_in_words, Proof}, domain::*, math::*, tree::Tree};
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
    let mut k = 0;
    loop {
        let l = n2(s);
        lambda *= l;
        s = s.map(|z| z.map(|x| x / l.sqrt()));
        if lambda < eps || k == 96 {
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
                k += 1;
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
    (2.0 * (best as f64).sqrt(), k)
}

/// Evenly spread points on the sphere.
fn sphere(n: usize) -> impl Iterator<Item = V3> {
    (0..n).map(move |i| {
        let z = 1.0 - (2 * i + 1) as f64 / n as f64;
        let a = i as f64 * 2.399963229728653;
        let r = (1.0 - z * z).sqrt();
        [r * a.cos(), r * a.sin(), z]
    })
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
    let with_inverses = |g: &[M; 2]| g.iter().map(|g| g.normalized().unwrap()).flat_map(|g| [g, g.inv()]).collect::<Vec<M>>();
    // Includes groups where the inequality is an equality.
    let discrete = [
        ("schottky", schottky()), ("sanov", sanov()), ("torus", torus()), ("gasket", gasket()), ("figure eight", figure_eight()),
        ("parabolic", parabolic()), ("modular", modular()), ("torsion + cusp", torsion_and_cusp()), ("order 5", rotations(0.4)),
        ("order 7", rotations(3. / 7.)), ("quasifuchsian", grandma(c(1.87, 0.1), c(1.87, -0.1))), ("fibre", fibre()), ("golden", golden()),
    ];
    let mut seed = 88172645463325252;
    for (name, g) in discrete {
        assert_eq!(find_proof_in_words(&with_inverses(&g)), None, "{name}");
        // Changing coordinates changes the rounding errors.
        for _ in 0..5 {
            let t = M([0; 4].map(|_| c(random(&mut seed), random(&mut seed)))).normalized().unwrap();
            let h = g.map(|m| t.mul(&m.normalized().unwrap()).mul(&t.inv()));
            assert_eq!(find_proof_in_words(&with_inverses(&h)), None, "{name}, moved");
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
        let proof = find_proof_in_words(&with_inverses(&g));
        assert!(!(d.complete && proof.is_some()), "{g:?}");
        assert!(d.proof.is_none() || d.outline.is_empty());
        if d.complete { domains += 1 } else if d.proof.is_some() { proofs += 1 } else { neither += 1 }
    }
    println!("random groups: {domains} with a domain, {proofs} proved indiscrete, {neither} undecided; slowest {:.0} ms", 1e3 * worst);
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
        let near = sphere(20_000).filter(|&u| limit_distance(&d, u, EPS).0 < PIXEL).count();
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
    for u in sphere(100_000) {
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
        tree.build(&g, 40, 0.0015, 3_000_000);
        // Images of a limit point under every element found.
        let cloud: Vec<V3> = tree.elements().map(|e| to_sphere(unit(e.apply(g[1].limit_points()[0])))).collect();
        let mut missed = 0;
        for &p in cloud.iter().step_by(cloud.len() / 20_000 + 1) {
            if limit_distance(&d, p, EPS).0 > 0.25 * PIXEL {
                missed += 1;
            }
        }
        let mut ratios: Vec<f64> = vec![];
        for u in sphere(3000) {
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

#[test]
fn tree_counts() {
    let mut t = Tree::default();
    // A free group has 4·3^(d-1) elements at distance d.
    t.build(&schottky(), 7, 0.0, usize::MAX);
    assert_eq!(t.gpu_vertices.len(), 1 + 2 * (3usize.pow(7) - 1));
    assert_eq!(t.gpu_edges.len(), t.gpu_vertices.len() - 1);
    // ℤ² has 4d elements at distance d.
    t.build(&parabolic(), 20, 0.0, usize::MAX);
    assert_eq!(t.gpu_vertices.len(), 1 + 2 * 20 * 21);
    for (name, g) in [("schottky", schottky()), ("sanov", sanov()), ("torus", torus()), ("gasket", gasket()), ("figure eight", figure_eight())] {
        for (depth, size) in [(10, 0.015), (14, 0.015), (14, 0.004), (20, 0.004)] {
            t.build(&g, depth, size, 600_000);
            let start = Instant::now();
            t.build(&g, depth, size, 600_000);
            println!("{name:14} depth {depth} size {size} vertices {:7} edges {:7} {:?}", t.gpu_vertices.len(), t.gpu_edges.len(), start.elapsed());
        }
    }
}
