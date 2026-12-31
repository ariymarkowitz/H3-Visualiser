<script lang="ts" module>
  // partialMatch: accepts in-progress edits ("+", "3+", "1.5+2") so onInput doesn't reject mid-typing.
  const partialMatch = /^\s*([+-]?\s*(\d+(\.\d*)?|\.\d+)?)?\s*([+-]?\s*(\d+(\.\d*)?|\.\d+)?i?)?\s*$/
  // fullMatch: extracts re_sign/re/im_sign/im (or im2 alone) when the input is a complete expression.
  const fullMatch = /^\s*(((?<re_sign>[+-])?\s*(?<re>\d+(\.\d*)?|\.\d+))\s*((?<im_sign>[+-])\s*(?<im>\d+(\.\d*)?|\.\d+)?\s*(?<has_imag>i))?|(?<im_sign2>[+-]?)?\s*(?<im2>\d+(\.\d*)?|\.\d+)?\s*(?<has_imag2>i))\s*$/
</script>

<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements'
  import { cIsZero, cEqualOpt, complex, type Complex } from '../math/math'
  import { echoGuard } from '../utils/echoGuard.svelte'
  import { validator } from '../utils/validator.svelte'

  type ComplexInputProps = Omit<HTMLInputAttributes, 'value' | 'type'> & {
    value?: Complex
  }

  let { value = $bindable(complex(0)), ...rest }: ComplexInputProps = $props()

  // Apply optional sign to optional magnitude; missing magnitude means 1
  // (so e.g. "+i" parses as +1*i).
  function signed(sign: string | undefined, mag: string | undefined): number {
    const s = sign === '-' ? -1 : 1
    return mag ? s * parseFloat(mag) : s
  }

  function parse(input: string): Complex {
    const g = fullMatch.exec(input)?.groups
    if (!g) return complex(0)
    if (g.re) {
      const re = signed(g.re_sign, g.re)
      return g.has_imag ? complex(re, signed(g.im_sign, g.im)) : complex(re)
    }
    if (g.has_imag2) return complex(0, signed(g.im_sign2, g.im2))
    return complex(0)
  }

  function formatShort(n: number) {
    const precision = Math.min(2, n.toString().split('.')[1]?.length ?? 0)
    return n.toFixed(precision)
  }

  // Omit a unit coefficient, so ±1 formats as "i"/"-i".
  function formatImag(n: number) {
    return Math.abs(n) === 1 ? `${n < 0 ? '-' : ''}i` : `${formatShort(n)}i`
  }

  function toString(z: Complex) {
    if (cIsZero(z)) return '0'
    if (z.re === 0) return formatImag(z.im)
    if (z.im === 0) return formatShort(z.re)
    return `${formatShort(z.re)}${z.im >= 0 ? '+' : '-'}${formatImag(Math.abs(z.im))}`
  }

  const input = validator<Complex>({
    parse: (s, { reject, emit }) => {
      if (s !== '' && !partialMatch.test(s)) return reject
      return emit(parse(s))
    },
    onEmit: c => ctrl.emit(c),
  })

  const ctrl = echoGuard({
    read: () => value,
    write: v => { value = v },
    equal: cEqualOpt,
    sync: v => input.set(v === undefined ? '' : toString(v)),
  })
</script>

<!-- Phones would start it with a capital 'I'. -->
<input type='text' autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" bind:value={input.text} oninput={input.validate} {...rest} />
