<script lang="ts">
  import { onMount } from 'svelte'
  import { getTheme, type Theme } from '../../style/themes/themes.svelte'
  import { cadd, cEqualOpt, cequal, complex, cnormsq, crmul, csub, type Complex } from '../math/math'
  import { useAnimationTimer } from '../utils/useAnimationTimer.svelte'
  import { useDrag } from '../utils/useDrag.svelte'
  import { useShiftKey } from '../utils/useShiftKey.svelte'
  import { echoGuard } from '../utils/echoGuard.svelte'
  import { accumulator } from '../utils/accumulator.svelte'
  import { RANGE, type Plot } from '../plot.svelte'

  type Props = {
    value?: Complex
    onchange?: (c: Complex) => void
    // Shades where this isn't discrete.
    plot?: Plot
    // Shown on top.
    message?: string
  }

  let { value, onchange, plot, message }: Props = $props()

  let width: number = $state(0)
  let height: number = $state(0)

  let pos: Complex = $state(complex(0))
  let target: Complex = $state(complex(0))

  let canvas: HTMLCanvasElement

  function syncCanvasSize() {
    const dpr = window.devicePixelRatio || 1
    const [w, h] = [canvas.clientWidth, canvas.clientHeight].map(n => Math.round(n * dpr))
    // Setting the size clears the canvas, and it is only redrawn if the size changes.
    if (w === width && h === height) return
    width = w
    height = h
    canvas.width = width
    canvas.height = height
  }

  const ctrl = echoGuard({
    read: () => value,
    write: v => { if (v !== undefined) onchange?.(v) },
    equal: cEqualOpt,
    sync: v => {
      const c = v ?? complex(0)
      pos = c
      target = c
    },
  })

  // Exponential decay constant for pos -> target interpolation (ms).
  const DECAY_MS = 90
  // Distance the cursor can stray from the locked axis before unlock.
  const SNAP_LOCK_RANGE = 0.3
  // How opaque the shading of the plot is, out of 255.
  const SHADE = 60

  function worldToScreen(c: Complex, width: number, height: number) {
    return {
      x: ((c.re + RANGE) / (2 * RANGE)) * width,
      y: height - ((c.im + RANGE) / (2 * RANGE)) * height,
    }
  }

  function screenToWorld(x: number, y: number, width: number, height: number): Complex {
    return complex(
      (x / width) * 2 * RANGE - RANGE,
      ((height - y) / height) * 2 * RANGE - RANGE,
    )
  }

  // Animation loop to smoothly interpolate pos towards target
  const anim = useAnimationTimer(dt => {
    const factor = 1 - Math.exp(-dt / DECAY_MS)
    const dz = csub(target, pos)
    if (cnormsq(dz) < 1e-5) {
      pos = target
      anim.stop()
    } else {
      pos = cadd(pos, crmul(dz, factor))
    }
    ctrl.emit(pos)
  })

  $effect(() => {
    if (!cequal(pos, target)) anim.start()
  })

  $effect(() => {
    draw(canvas, width, height, pos, getTheme(), shading)
  })

  // The plot as a picture, with a pixel for each of its points.
  const shading = $derived.by(() => {
    if (!plot) return undefined
    const { row, discrete } = plot
    const picture = new OffscreenCanvas(row, row)
    const ctx = picture.getContext('2d')
    if (!ctx) return undefined
    const image = ctx.createImageData(row, row)
    ctx.fillStyle = getTheme().ui.textColor
    ctx.fillRect(0, 0, 1, 1)
    const color = ctx.getImageData(0, 0, 1, 1).data
    discrete.forEach((is, i) => image.data.set([color[0], color[1], color[2], is ? 0 : SHADE], 4 * i))
    ctx.putImageData(image, 0, 0)
    return picture
  })

  function draw(canvas: HTMLCanvasElement, width: number, height: number, pos: Complex, theme: Theme, shading: OffscreenCanvas | undefined) {
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, width, height)

    if (shading) {
      // The points are in the middles of its pixels, and the outer ones are on the edges here.
      const [w, h] = [width, height].map(n => n / (shading.width - 1))
      ctx.drawImage(shading, -w / 2, -h / 2, width + w, height + h)
    }

    // Draw axes
    const origin = worldToScreen(complex(0, 0), width, height)

    ctx.beginPath()
    ctx.strokeStyle = theme.ui.lightBorder
    ctx.lineWidth = 1 * window.devicePixelRatio

    // X axis
    ctx.moveTo(0, origin.y)
    ctx.lineTo(width, origin.y)

    // Y axis
    ctx.moveTo(origin.x, 0)
    ctx.lineTo(origin.x, height)
    ctx.stroke()

    // Draw dot
    const screen = worldToScreen(pos, width, height)
    ctx.beginPath()
    ctx.fillStyle = theme.ui.textColor
    ctx.arc(screen.x, screen.y, 3 * window.devicePixelRatio, 0, 2 * Math.PI)
    ctx.fill()
  }

  const shift = useShiftKey()
  const drag = useDrag<{ startValue: Complex }>({
    onStart: () => ({ startValue: pos }),
  })

  // The mouse-driven world-space target, undefined when no drag is active.
  const freeTarget: Complex | undefined = $derived.by(() => {
    if (!drag.state.dragging) return undefined
    const { mouse } = drag.state
    const rect = canvas.getBoundingClientRect()
    const x = (mouse.x - rect.left) * window.devicePixelRatio
    const y = (mouse.y - rect.top) * window.devicePixelRatio
    return screenToWorld(x, y, canvas.width, canvas.height)
  })

  // Follow the larger-magnitude axis when shift is held.
  // Hold the lock as long as the mouse doesn't stray too far from the locked axis.
  const snapAxis = accumulator<'x' | 'y' | undefined>(undefined, prev => {
    if (!drag.state.dragging || !shift.down || !freeTarget) return undefined
    const start = drag.state.data.startValue
    const dx = Math.abs(freeTarget.re - start.re)
    const dy = Math.abs(freeTarget.im - start.im)
    const stillLocked = (prev === 'x' && dy <= SNAP_LOCK_RANGE) || (prev === 'y' && dx <= SNAP_LOCK_RANGE)
    return stillLocked ? prev : (dx > dy ? 'x' : 'y')
  })

  $effect(() => {
    if (!drag.state.dragging || !freeTarget) return
    const start = drag.state.data.startValue
    target = snapAxis.value === 'x' ? complex(freeTarget.re, start.im)
      : snapAxis.value === 'y' ? complex(start.re, freeTarget.im)
      : freeTarget
  })

  onMount(() => {
    syncCanvasSize()
    const resizeObserver = new ResizeObserver(syncCanvasSize)
    resizeObserver.observe(canvas, {box: 'device-pixel-content-box'})
    return () => resizeObserver.disconnect()
  })
</script>

<div class="plane-input">
<canvas class="plane-input-canvas" bind:this={canvas} onmousedown={drag.start}></canvas>
{#if message}
  <div class="message" role="status">{message}</div>
{/if}
</div>

<style>
  .plane-input {
    position: relative;
    width: var(--plane-size);
    height: var(--plane-size);
    border: 2px solid var(--ui-thickBorder);
  }
  .plane-input-canvas {
    width: 100%;
    height: 100%;
    cursor: crosshair;
    touch-action: none;
  }
  .message {
    position: absolute;
    bottom: 6px;
    left: 50%;
    transform: translateX(-50%);
    padding: 2px 8px;
    border-radius: 4px;
    font-size: 12px;
    white-space: nowrap;
    pointer-events: none;
    background-color: color-mix(in srgb, var(--ui-background) 80%, transparent);
  }
</style>
