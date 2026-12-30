//! Freely reduced words in the generators, which give the limit set its colors.
//!
//! For a group close to a geometrically infinite one, the words of the domain's faces
//! can have hundreds of thousands of letters, nearly all of which cancel in products.
//! The color only needs the first few letters of a product, so for a long word only the
//! start is kept, and the start of its inverse.

use std::rc::Rc;

/// The most letters to keep from each end. Products hardly ever cancel more than this. (It
/// has to fit in 16 bits.)
pub const KNOWN: usize = 60_000;

#[derive(Debug, Default)]
struct Ends {
    /// The first letters of the word, and of its inverse. They are 0..4 for g₁, g₁⁻¹, g₂
    /// and g₂⁻¹, so x ^ 1 is the inverse of x. Either can have fewer than `KNOWN` letters
    /// even if the word is longer.
    start: Vec<u8>,
    inverse_start: Vec<u8>,
    length: usize,
}

/// Cheap to clone.
#[derive(Clone, Debug, Default)]
pub struct Word(Rc<Ends>);

/// The start of a product, given that of each factor, how much of the first factor is
/// left, and how much of the second has gone.
fn join(a: &[u8], left: usize, b: &[u8], gone: usize) -> Vec<u8> {
    let mut out = Vec::with_capacity((a.len().min(left) + b.len()).min(KNOWN));
    out.extend(&a[..a.len().min(left)]);
    if out.len() == left {
        out.extend(b[gone..].iter().take(KNOWN - left));
    }
    out
}

impl Word {
    pub fn letter(x: u8) -> Word {
        Word(Rc::new(Ends { start: vec![x], inverse_start: vec![x ^ 1], length: 1 }))
    }

    pub fn len(&self) -> usize {
        self.0.length
    }

    /// Whether they have the same letters, as far as they are known.
    pub fn same(&self, other: &Word) -> bool {
        self.len() == other.len() && self.0.start == other.0.start && self.0.inverse_start == other.0.inverse_start
    }

    /// The letters known at the start.
    pub fn start(&self) -> &[u8] {
        &self.0.start
    }

    /// The letters known at the start of its inverse.
    pub fn inverse_start(&self) -> &[u8] {
        &self.0.inverse_start
    }

    pub fn inverse(&self) -> Word {
        let Ends { start, inverse_start, length } = &*self.0;
        Word(Rc::new(Ends { start: inverse_start.clone(), inverse_start: start.clone(), length: *length }))
    }

    /// If more cancels than is known, the rest is taken not to.
    pub fn concat(&self, other: &Word) -> Word {
        let (a, b) = (&*self.0, &*other.0);
        let gone = a.inverse_start.iter().zip(&b.start).take_while(|(x, y)| x == y).count();
        Word(Rc::new(Ends {
            start: join(&a.start, a.length - gone, &b.start, gone),
            inverse_start: join(&b.inverse_start, b.length - gone, &a.inverse_start, gone),
            length: (a.length - gone).saturating_add(b.length - gone),
        }))
    }
}

/// Words packed for the shader, two bits per letter.
#[derive(Default)]
pub struct Packed(pub Vec<u32>);

impl Packed {
    /// Adds the starts of a word and its inverse. Gives where each of them is, the length,
    /// and how many letters are known of each (16 bits each).
    pub fn add(&mut self, word: &Word) -> [u32; 4] {
        let Ends { start, inverse_start, length } = &*word.0;
        let [i, j] = [start, inverse_start].map(|letters| {
            let at = self.0.len() as u32;
            self.0.extend(letters.chunks(16).map(|c| c.iter().rev().fold(0, |bits, &x| bits << 2 | x as u32)));
            at
        });
        [i, j, (*length).min(u32::MAX as usize) as u32, start.len() as u32 | (inverse_start.len() as u32) << 16]
    }
}

/// How many letters cancel in the product of each pair of words, as far as is known. Each
/// is given as by `Packed::add`. For the i-th and j-th of n, it is number i * n + j, at 16
/// bits each.
pub fn cancellations(words: &[u32], refs: &[[u32; 4]]) -> Vec<u32> {
    let mut out = vec![0u32; (refs.len() * refs.len()).div_ceil(2)];
    for (i, a) in refs.iter().enumerate() {
        for (j, b) in refs.iter().enumerate() {
            let most = (a[3] >> 16).min(b[3] & 0xffff);
            let (x, y) = (&words[a[1] as usize..], &words[b[0] as usize..]);
            let mut n = 0;
            while n < most {
                let differ = x[n as usize / 16] ^ y[n as usize / 16];
                if differ != 0 {
                    n += differ.trailing_zeros() / 2;
                    break;
                }
                n += 16;
            }
            let k = i * refs.len() + j;
            out[k / 2] |= n.min(most) << (16 * (k % 2));
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn products_match_plain_words() {
        let mut seed = 1u32;
        let mut words: Vec<(Word, Vec<u8>)> = (0..4).map(|x| (Word::letter(x), vec![x])).collect();
        let mut longest = 0;
        for _ in 0..3000 {
            let mut pick = || {
                seed ^= seed << 13;
                seed ^= seed >> 17;
                seed ^= seed << 5;
                // Mostly recent words, so that they grow, but with some of the first.
                words[words.len() - 1 - seed as usize % words.len().min(if seed & 0x3000 == 0 { 4000 } else { 12 })].clone()
            };
            let (a, b) = (pick(), pick());
            let mut plain = a.1.clone();
            for &x in &b.1 {
                if plain.last() == Some(&(x ^ 1)) { plain.pop(); } else { plain.push(x); }
            }
            if plain.is_empty() || plain.len() > 2 * KNOWN {
                continue;
            }
            let gone = (a.1.len() + b.1.len() - plain.len()) / 2;
            let known = a.0 .0.inverse_start.len().min(b.0 .0.start.len());
            if gone >= known && known < a.1.len().min(b.1.len()) {
                continue;
            }
            longest = longest.max(plain.len());
            let word = a.0.concat(&b.0);
            assert_eq!(word.len(), plain.len());
            assert!(plain.starts_with(word.start()));
            let back: Vec<u8> = plain.iter().rev().map(|x| x ^ 1).collect();
            assert!(back.starts_with(word.inverse().start()));
            let whole = |w: &(Word, Vec<u8>)| w.0.start().len() == w.1.len();
            assert!(!whole(&a) || !whole(&b) || plain.len() > KNOWN || word.start() == plain);
            let mut packed = Packed::default();
            let refs = [packed.add(&a.0), packed.add(&b.0)];
            assert_eq!(cancellations(&packed.0, &refs)[0] >> 16, gone as u32);
            words.push((word.inverse(), back));
            words.push((word, plain));
        }
        assert!(longest > KNOWN);
    }
}
