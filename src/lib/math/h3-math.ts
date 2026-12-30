import { cadd, cconj, cmul, cnormsq, complex, crmul, csub, mnormalize, vadd, vcross, vdot, vec3, vnormalize, vrmul, type CMat, type Vec3 } from './math'

// Hyperbolic 3-space is modelled as the hyperboloid of points (x, y, z, t) with
// t² - x² - y² - z² = 1. The Poincaré ball point is (x, y, z) / (t + 1). A
// matrix m with determinant 1 acts on the Hermitian matrix
//   h = [t + z, x - iy; x + iy, t - z]
// by h -> m h m*, up to the sign of y. The same convention is used in
// wasm/src/math.rs.

// The action of m as a 4x4 matrix, in column-major order. m must have
// determinant 1.
export function lorentz(m: CMat): number[] {
  const [a, b, c, d] = m
  // m h m* for h with a single 1 at each position, as the entries needed below.
  const image = (left: [typeof a, typeof a], right: [typeof a, typeof a]) => ({
    p: cmul(left[0], cconj(right[0])),
    q: cmul(left[0], cconj(right[1])),
    s: cmul(left[1], cconj(right[1])),
  })
  type Image = ReturnType<typeof image>
  const col0: [typeof a, typeof a] = [a, c]
  const col1: [typeof a, typeof a] = [b, d]
  const [e00, e01, e10, e11] = [image(col0, col0), image(col0, col1), image(col1, col0), image(col1, col1)]
  const sum = (u: Image, v: Image): Image => ({ p: cadd(u.p, v.p), q: cadd(u.q, v.q), s: cadd(u.s, v.s) })
  const difference = (u: Image, v: Image): Image => ({ p: csub(u.p, v.p), q: csub(u.q, v.q), s: csub(u.s, v.s) })
  const point = ({ p, q, s }: Image) => [q.re, -q.im, (p.re - s.re) / 2, (p.re + s.re) / 2]

  // The image of y is the image of h = [0, -i; i, 0], that is i(e10 - e01).
  const { p, q, s } = difference(e10, e01)
  const turn = (z: typeof a) => ({ re: -z.im, im: z.re })
  return [
    ...point(sum(e01, e10)),
    ...point({ p: turn(p), q: turn(q), s: turn(s) }),
    ...point(difference(e00, e11)),
    ...point(sum(e00, e11)),
  ]
}

// Where m takes the origin, in the ball. m must have determinant 1.
export function ballImage([a, b, c, d]: CMat): Vec3 {
  const q = cadd(cmul(a, cconj(c)), cmul(b, cconj(d)))
  const [top, bottom] = [cnormsq(a) + cnormsq(b), cnormsq(c) + cnormsq(d)]
  const t = (top + bottom) / 2
  return vrmul(vec3(q.re, -q.im, (top - bottom) / 2), 1 / (t + 1))
}

// real + factor * [z, x - iy; x + iy, -z]
function pauli(real: number, { x, y, z }: Vec3, factor = complex(1)): CMat {
  const one = complex(real)
  return [cadd(one, crmul(factor, z)), cmul(factor, complex(x, -y)), cmul(factor, complex(x, y)), csub(one, crmul(factor, z))]
}

// Moves the origin to p, a point in the ball, without turning.
export function translationTo(p: Vec3): CMat {
  return mnormalize(pauli(1, p))
}

export function rotationAbout(axis: Vec3, angle: number): CMat {
  return pauli(Math.cos(angle / 2), vnormalize(axis), complex(0, -Math.sin(angle / 2)))
}

// The smallest rotation around the origin that takes the direction of a to that of b. If they are
// opposite, it is around the axis given, or as close to that as it can be.
export function rotationBetween(a: Vec3, b: Vec3, axis: Vec3): CMat {
  const [from, to] = [vnormalize(a), vnormalize(b)]
  const level = 1 + vdot(from, to)
  if (level < 1e-9) return rotationAbout(vadd(axis, vrmul(from, -vdot(axis, from))), Math.PI)
  return mnormalize(pauli(level, vcross(from, to), complex(0, -1)))
}
