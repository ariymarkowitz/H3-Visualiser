export interface Complex {
  re: number
  im: number
}

export function complex(re: number, im: number = 0): Complex {
  return { re, im }
}

export function cmul(a: Complex, b: Complex): Complex {
  return complex(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re)
}

export function cadd(a: Complex, b: Complex): Complex {
  return complex(a.re + b.re, a.im + b.im)
}

export function csub(a: Complex, b: Complex): Complex {
  return complex(a.re - b.re, a.im - b.im)
}

function cneg(a: Complex): Complex {
  return complex(-a.re, -a.im)
}

export function cconj(a: Complex): Complex {
  return complex(a.re, -a.im)
}

function cdot(a: Complex, b: Complex): number {
  return a.re * b.re + a.im * b.im
}

export function cnormsq(a: Complex): number {
  return cdot(a, a)
}

function cnorm(a: Complex): number {
  return Math.hypot(a.re, a.im)
}

function cdiv(a: Complex, b: Complex): Complex {
  const n = cnormsq(b)
  return complex(cdot(a, b) / n, (b.re * a.im - b.im * a.re) / n)
}

export function crmul(a: Complex, b: number): Complex {
  return complex(a.re * b, a.im * b)
}

function crdiv(a: Complex, b: number): Complex {
  return complex(a.re / b, a.im / b)
}

// csqrt has two branches: purely-imaginary axis (z.re≤0, z.im=0) avoids
// cancellation in the general formula.
function csqrt(z: Complex): Complex {
  if (z.im === 0 && z.re <= 0) return complex(0, Math.sqrt(-z.re))
  const r = cnorm(z)
  const mul = Math.sqrt(0.5 / (r + z.re))
  return complex((z.re + r) * mul, z.im * mul)
}

function csqr(a: Complex): Complex {
  return cmul(a, a)
}

export function cIsZero(a: Complex, e = 0) {
  return Math.abs(a.re) <= e && Math.abs(a.im) <= e
}

export function cequal(a: Complex, b: Complex) {
  return a.re === b.re && a.im === b.im
}

export function cEqualOpt(a: Complex | undefined, b: Complex | undefined) {
  if (a === undefined || b === undefined) return a === b
  return cequal(a, b)
}

function cpow(z: Complex, exp: number) {
  const theta = Math.atan2(z.im, z.re) * exp
  return crmul(complex(Math.cos(theta), Math.sin(theta)), cnorm(z) ** exp)
}

export type CMat = [Complex, Complex, Complex, Complex]

export function mmul(a: CMat, b: CMat): CMat {
  return [
    cadd(cmul(a[0], b[0]), cmul(a[1], b[2])),
    cadd(cmul(a[0], b[1]), cmul(a[1], b[3])),
    cadd(cmul(a[2], b[0]), cmul(a[3], b[2])),
    cadd(cmul(a[2], b[1]), cmul(a[3], b[3]))
  ]
}

function det(a: CMat): Complex {
  return csub(cmul(a[0], a[3]), cmul(a[1], a[2]))
}

function tr(a: CMat): Complex {
  return cadd(a[0], a[3])
}

export function mIsSingular(a: CMat): boolean {
  return cnormsq(det(a)) < 1e-20
}

export function minv(a: CMat): CMat {
  const d = det(a)
  return [cdiv(a[3], d), cdiv(cneg(a[1]), d), cdiv(cneg(a[2]), d), cdiv(a[0], d)]
}

export function mId(): CMat {
  return [complex(1, 0), complex(0, 0), complex(0, 0), complex(1, 0)]
}

// Raises a 2x2 matrix to a (possibly non-integer) power via Cayley-Hamilton:
// M^n = α·M + β·I, where with s = tr(M)/2 and μ = √(s² - det(M)) the
// eigenvalues are λ± = s ± μ and:
//   α = (λ+^n - λ-^n) / (2μ),   β = λ+^n - α·λ+
// At the parabolic limit μ → 0 the formula collapses to α = n·s^(n-1),
// β = (1−n)·s^n, handled directly to avoid 0/0.
export function mpow(m: CMat, n: number): CMat {
  const s = crdiv(tr(m), 2)
  const muSq = csub(csqr(s), det(m))
  const mu = csqrt(muSq)

  let alpha: Complex
  let beta: Complex
  if (cnormsq(mu) <= 1e-14 * cnormsq(s)) {
    alpha = crmul(cpow(s, n - 1), n)
    beta = crmul(cpow(s, n), 1 - n)
  } else {
    const lp = cpow(cadd(s, mu), n)
    const lm = cpow(csub(s, mu), n)
    alpha = cdiv(csub(lp, lm), crmul(mu, 2))
    beta = csub(lp, cmul(alpha, cadd(s, mu)))
  }

  return [
    cadd(cmul(alpha, m[0]), beta),
    cmul(alpha, m[1]),
    cmul(alpha, m[2]),
    cadd(cmul(alpha, m[3]), beta),
  ]
}

// Scales a nonsingular matrix to determinant 1.
export function mnormalize(a: CMat): CMat {
  const s = csqrt(det(a))
  return [cdiv(a[0], s), cdiv(a[1], s), cdiv(a[2], s), cdiv(a[3], s)]
}

export function mequal(a: CMat, b: CMat): boolean {
  return a.every((z, i) => cequal(z, b[i]))
}

export function allEqual(a: CMat[], b: CMat[]): boolean {
  return a.length === b.length && a.every((m, i) => mequal(m, b[i]))
}

// A matrix as 8 numbers, and back again, starting from the i-th.
export function packMatrix(m: CMat): number[] {
  return m.flatMap(z => [z.re, z.im])
}

export function unpackMatrix(data: ArrayLike<number>, i = 0): CMat {
  return [0, 2, 4, 6].map(k => complex(data[i + k], data[i + k + 1])) as CMat
}

export function makedet1(m: CMat, i: number): Complex | undefined {
  if (cIsZero(m[3-i])) return undefined
  // Diagonal (i=0,3): m[i] = (m[1]*m[2] + 1) / m[3-i]
  // Anti-diagonal (i=1,2): m[i] = (m[0]*m[3] - 1) / m[3-i]
  const diag = i === 0 || i === 3
  const p = diag ? cmul(m[1], m[2]) : cmul(m[0], m[3])
  return cdiv(complex(p.re + (diag ? 1 : -1), p.im), m[3-i])
}

export interface Vec3 {
  x: number
  y: number
  z: number
}

export function vec3(x: number, y: number, z: number) {
  return { x, y, z }
}

export function vadd(a: Vec3, b: Vec3): Vec3 {
  return vec3(a.x + b.x, a.y + b.y, a.z + b.z)
}

export function vrmul(a: Vec3, b: number): Vec3 {
  return vec3(a.x * b, a.y * b, a.z * b)
}

function vnormsq(v: Vec3): number {
  return v.x * v.x + v.y * v.y + v.z * v.z
}

export function vnorm(v: Vec3): number {
  return Math.sqrt(vnormsq(v))
}

export function vnormalize(v: Vec3): Vec3 {
  return vrmul(v, 1 / vnorm(v))
}

export function vdot(a: Vec3, b: Vec3) {
  return a.x * b.x + a.y * b.y + a.z * b.z
}

export function vcross(a: Vec3, b: Vec3) {
  return vec3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
}
