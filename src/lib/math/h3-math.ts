import { cadd, cconj, cmul, cnormsq, complex, crmul, csub, mmul, mnormalize, vadd, vcross, vdot, vec3, vnormalize, vrmul, type CMat, type Vec3 } from './math'

// Hyperbolic 3-space is modelled as the hyperboloid of points (x, y, z, t) with
// t² - x² - y² - z² = 1. The Poincaré ball point is (x, y, z) / (t + 1). A
// matrix m with determinant 1 acts on the Hermitian matrix
//   h = [t + z, x - iy; x + iy, t - z]
// by h -> m h m*, up to the sign of y. The same convention is used in
// wasm/src/math.rs.

// h for each of x, y, z and t.
const AXES: CMat[] = [
  [complex(0), complex(1), complex(1), complex(0)],
  [complex(0), complex(0, -1), complex(0, 1), complex(0)],
  [complex(1), complex(0), complex(0), complex(-1)],
  [complex(1), complex(0), complex(0), complex(1)],
]

// The action of m as a 4x4 matrix, in column-major order. m must have
// determinant 1.
export function lorentz(m: CMat): number[] {
  const star = [m[0], m[2], m[1], m[3]].map(cconj) as CMat
  return AXES.flatMap(h => {
    const [p, q, , s] = mmul(mmul(m, h), star)
    return [q.re, -q.im, (p.re - s.re) / 2, (p.re + s.re) / 2]
  })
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
