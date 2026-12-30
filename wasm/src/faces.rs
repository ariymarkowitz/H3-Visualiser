//! How the faces of a domain are glued together, and the lines where they meet.

use crate::hyperboloid::*;
use crate::math::*;
use crate::word::Word;
use std::{collections::HashMap, f64::consts::PI};

#[derive(Clone, Debug)]
pub struct Face {
    /// The unit normal, pointing out.
    pub normal: Point,
    /// What takes the outside of this face into the domain.
    pub element: M,
    pub pairing: Lorentz,
    /// The word of the element or its inverse, whichever comes first, so that paired faces agree.
    /// Long ones are cut short.
    word: Vec<u8>,
    /// The face this one is glued to, which can be itself. If the domain isn't finished, it may not
    /// have been found.
    pub pair: Option<usize>,
    /// Whether this is the first of the pair. That depends on the words, not on where the faces are.
    pub first: bool,
    /// The same for both of a pair. It only depends on the word, so it stays the same as the group
    /// changes.
    pub number: u32,
}

/// The most letters of a word to look at.
const WORD_LETTERS: usize = 64;
/// How far a face can be from where its pair goes, from rounding.
const PAIR_EPS: f64 = 1e-4;
/// The same if the domain isn't finished, but the group doesn't look geometrically infinite. Then it can
/// have several copies of a face very close to each other, which count as one, so that they have pairs.
const ROUGH_PAIR_EPS: f64 = 1e-3;

/// Of two words, the shorter, or else the first alphabetically.
fn first_word<'a>(a: &'a [u8], b: &'a [u8]) -> &'a [u8] {
    if (a.len(), a) < (b.len(), b) { a } else { b }
}

/// Numbers the short words, counting each and its inverse as the same.
fn short_words() -> HashMap<Vec<u8>, u32> {
    let mut numbers = HashMap::new();
    let mut words: Vec<Vec<u8>> = vec![vec![]];
    for _ in 0..5 {
        words = words
            .iter()
            .flat_map(|w| (0..4u8).filter(|&x| w.last() != Some(&(x ^ 1))).map(|x| [&w[..], &[x]].concat()))
            .collect();
        for w in &words {
            let inverse: Vec<u8> = w.iter().rev().map(|x| x ^ 1).collect();
            if first_word(w, &inverse) == w {
                numbers.insert(w.clone(), numbers.len() as u32);
            }
        }
    }
    numbers
}

thread_local! {
    static SHORT_WORDS: HashMap<Vec<u8>, u32> = short_words();
}

fn word_number(word: &[u8]) -> u32 {
    let short = SHORT_WORDS.with(|words| words.get(word).copied());
    short.unwrap_or_else(|| word.iter().fold(7, |n: u32, &x| n.wrapping_mul(31).wrapping_add(x as u32 + 1)))
}

impl Face {
    fn new(element: M, word: &Word) -> Face {
        let element = element.normalized().unwrap_or(element);
        let pairing = lorentz(&element);
        // The face is halfway between the middle and this point of its orbit, which the element takes
        // to the middle.
        let v = [-pairing[0][3], -pairing[1][3], -pairing[2][3]];
        // This is t - 1. If the point is close to the middle, t itself is rounded too much for that.
        let square = dot(v, v);
        let rise = square / ((1.0 + square).sqrt() + 1.0);
        let [own, inverse] = [word.start(), word.inverse_start()].map(|w| &w[..w.len().min(WORD_LETTERS)]);
        let word = first_word(own, inverse);
        Face {
            normal: times(point(v, rise), 1.0 / (2.0 * rise).sqrt()),
            element,
            pairing,
            word: word.to_vec(),
            pair: None,
            first: own == word,
            number: 0,
        }
    }

    /// The isometries themselves are red and blue, like their loops.
    pub fn color(&self) -> [f64; 3] {
        let hue = self.number as f64 * 0.61803398875;
        [0.0, 1.0, 2.0].map(|k| 0.55 + 0.35 * (2.0 * PI * (hue - k / 3.0)).cos())
    }
}

/// The faces with these elements. If the domain isn't finished, they are those found so far, and it could
/// be `infinite`, for a group that looks geometrically infinite.
pub fn faces(elements: &[(M, Word)], complete: bool, infinite: bool) -> Vec<Face> {
    let eps = if infinite { PAIR_EPS } else { ROUGH_PAIR_EPS };
    let apart = |a: Point, b: Point| plus(a, b, -1.0).iter().map(|x| x * x).sum::<f64>();
    let mut faces: Vec<Face> = elements.iter().map(|(element, word)| Face::new(*element, word)).collect();
    if !complete {
        // Rounding error can give the same face twice.
        let normals: Vec<Point> = faces.iter().map(|f| f.normal).collect();
        let near = |n: Point, m: Point| apart(n, m) < (eps * n[3]).powi(2) + eps * eps;
        let mut i = 0..;
        faces.retain(|f| !normals[..i.next().unwrap()].iter().any(|&m| near(f.normal, m)));
    }
    // If the isometries have relations, paired faces can be found by different words.
    let paired: Vec<Option<usize>> = faces
        .iter()
        .map(|face| {
            // The paired face is where the outside of this one goes.
            let image = times(apply(&face.pairing, face.normal), -1.0);
            let (off, j) = faces.iter().enumerate().map(|(j, f)| (apart(f.normal, image), j)).min_by(|a, b| a.0.total_cmp(&b.0))?;
            (complete || off < eps * eps * dot(space(image), space(image))).then_some(j)
        })
        .collect();
    let words: Vec<Vec<u8>> = faces
        .iter()
        .zip(&paired)
        .map(|(face, pair)| pair.map_or(&face.word[..], |j| first_word(&face.word, &faces[j].word)).to_vec())
        .collect();
    let own: Vec<bool> = faces.iter().zip(&words).map(|(face, word)| face.first && face.word == *word).collect();
    for (i, pair) in paired.iter().enumerate() {
        if let Some(j) = pair.filter(|&j| complete || paired[j] == Some(i)) {
            faces[i].word = words[i].clone();
            faces[i].pair = Some(j);
            faces[i].first = if own[i] == own[j] { i <= j } else { own[i] };
        }
        faces[i].number = word_number(&faces[i].word);
    }
    faces
}

/// The face that a point is furthest outside of, if any.
pub fn furthest(faces: &[Face], p: Point) -> Option<&Face> {
    let mut most = 1e-9;
    let mut worst = None;
    for face in faces {
        let out = product(face.normal, p);
        if out > most {
            (most, worst) = (out, Some(face));
        }
    }
    worst
}

/// Whether an isometry is a rotation.
pub fn turns(m: &M) -> bool {
    let t = m.trace();
    t.im.abs() < 1e-4 && t.re.abs() < 2.0 - 1e-4
}

/// Whether two planes with this product touch at infinity, up to rounding error. That can make them look
/// like they meet, very far away.
pub fn touches(cosine: f64) -> bool {
    (cosine + 1.0).abs() < 1e-6
}

/// Part of an edge of the domain, or of the axis of a rotation.
pub struct Line {
    pub rod: Rod,
    pub axis: bool,
    /// The faces that meet there. Both are the same if a face is folded there.
    pub faces: [usize; 2],
}

/// The shortest lines to find, in the Klein model.
const SHORTEST: f64 = 1e-4;

/// Unit normals of two planes meeting at right angles in the axis of a half turn. They are what it takes
/// to their negatives.
fn half_turn(m: &Lorentz) -> Option<[Point; 2]> {
    let mut out: Vec<Point> = vec![];
    for i in 0..4 {
        let mut v = [0.0; 4];
        v[i] = 1.0;
        let mut w = plus(v, apply(m, v), -1.0);
        for &n in &out {
            w = plus(w, n, -product(w, n));
        }
        if out.len() < 2 && product(w, w) > 1e-3 {
            out.push(unit_normal(w));
        }
    }
    out.try_into().ok()
}

/// The part in the domain of the line where two planes meet.
fn meet(a: Point, b: Point, faces: &[Face]) -> Option<Rod> {
    let cosine = product(a, b);
    let sine = 1.0 - cosine * cosine;
    if sine < 1e-9 || touches(cosine) {
        return None;
    }
    // The nearest point of the line to the middle of the domain, by removing the normals.
    let s = (b[3] - cosine * a[3]) / sine;
    let r = a[3] - cosine * s;
    let p = on_hyperboloid(plus(plus(ORIGIN, a, r), b, s));
    // At right angles to all three. It has no t part, as that point is the nearest.
    let d = point(unit_vector(cross(space(a), space(b))), 0.0);
    // Other faces can touch the edge, up to rounding error.
    let slack = 1e-5 * p[3];
    let (mut low, mut high) = (-1.0f64, 1.0f64);
    for face in faces {
        let (at, speed) = (product(face.normal, p) - slack, product(face.normal, d));
        if speed.abs() < slack {
            if at > 0.0 {
                return None;
            }
        } else if speed > 0.0 {
            high = high.min(-at / speed);
        } else {
            low = low.max(-at / speed);
        }
        if high - low < SHORTEST {
            return None;
        }
    }
    Some(Rod { p, d, low, high })
}

/// The edges of the domain, and the axes of rotations through its faces.
pub fn lines(faces: &[Face]) -> Vec<Line> {
    let mut out = vec![];
    let mut middles: Vec<Point> = vec![];
    let mut add = |a: Point, b: Point, axis: bool, sides: [usize; 2]| {
        let Some(rod) = meet(a, b, faces) else { return };
        // If more than two faces meet there, it is found more than once.
        let middle = on_hyperboloid(plus(rod.p, rod.d, (rod.low + rod.high) / 2.0));
        let near = |m: &Point| plus(*m, middle, -1.0).iter().map(|x| x * x).sum::<f64>().sqrt() < 1e-3 * m[3];
        if axis || !middles.iter().any(near) {
            middles.push(middle);
            out.push(Line { rod, axis, faces: sides });
        }
    };
    for (i, face) in faces.iter().enumerate() {
        let turning = turns(&face.element);
        let image = times(apply(&face.pairing, face.normal), -1.0);
        for (j, other) in faces.iter().enumerate().skip(i + 1) {
            // The faces on each side of an axis are paired.
            let apart = plus(image, other.normal, -1.0).iter().map(|x| x * x).sum::<f64>().sqrt();
            add(face.normal, other.normal, turning && apart < 1e-3, [i, j]);
        }
        // A half turn swaps the sides of its axis within the face, so it moves the middle of the domain
        // straight across it.
        if turning && face.element.trace().re.abs() < 1e-4 {
            if let Some([r, s]) = half_turn(&face.pairing) {
                add(r, s, true, [i, i]);
            }
        }
    }
    out
}
