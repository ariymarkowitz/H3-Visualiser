<script lang="ts" module>
  import type { Snippet } from 'svelte'
  import type { DomainStyle, LimitSetColor, LimitSetVisibility, RGB, Status } from './gpu/renderer'

  import type { QualityName } from './gpu/quality'

  type RendererProps = {
    gens: CMat[]
    // For each isometry in gens, the colors of it and its inverse.
    rawColors: string[][]
    letterColors: string[][]
    // Whether to show the edges of each isometry in gens, and everything past them.
    shown: boolean[]
    limitSetColor: LimitSetColor
    limitSetVisibility: LimitSetVisibility
    // Shown only if one is found.
    domainStyle: DomainStyle
    animateIso?: CMat
    quality: QualityName
    // Whether to show the quotient from inside, instead of the ball.
    inside?: boolean
    // Where to start inside the quotient, as given by getInsideView.
    insideView?: number[]
    // Called when the camera moves there.
    onmoved?: () => void
    onstatus?: (status: Status) => void
    // Called as the tree is dragged, with what gens should be.
    ongens?: (gens: CMat[]) => void
    // Called after that, with what they were before.
    ondragged?: (before: CMat[]) => void
    // Laid over the picture.
    children?: Snippet
  }

  const parser = document.createElement('canvas').getContext('2d')!

  // Reads any opaque CSS color.
  function parseColor(css: string): RGB {
    parser.fillStyle = css
    const hex = parser.fillStyle
    return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) as RGB
  }
</script>

<script lang="ts">
  import { onMount } from 'svelte'
  import { Renderer, type Place } from './gpu/renderer'
  import { type CMat } from './math/math'
  import { getTheme } from '../style/themes/themes.svelte'

  let { gens, rawColors, letterColors, shown, limitSetColor, limitSetVisibility, domainStyle, animateIso, quality, inside = false, insideView, onmoved, onstatus, ongens, ondragged, children }: RendererProps = $props()

  let canvas: HTMLCanvasElement
  let renderer: Renderer | undefined = $state.raw()
  let error: string | undefined = $state()

  export const getPlace = () => renderer?.place
  export const getInsideView = () => renderer?.insideView
  export const setPlace = (place: Place) => {
    if (renderer) renderer.place = place
  }

  $effect(() => renderer?.setQuality(quality))
  $effect(() => renderer?.setGroup(gens))
  $effect(() => renderer?.setInside(inside))

  $effect(() => {
    const theme = getTheme()
    renderer?.setLook({
      background: parseColor(theme.ui.background),
      foreground: parseColor(theme.canvas.foreground),
      axes: theme.canvas.axisColors.map(parseColor),
      generators: rawColors.flat().map(parseColor),
      letters: letterColors.flat().map(parseColor),
      shown,
      limitSetColor,
      limitSetVisibility,
      domain: parseColor(theme.canvas.domainColor),
      domainStyle,
    })
  })

  onMount(() => {
    let id: number
    let t = 0
    let lastTime: number | undefined
    let lastPlace: number[] | undefined

    function frame(time: number) {
      id = requestAnimationFrame(frame)
      if (!renderer) return
      if (animateIso) {
        t = lastTime === undefined ? 0 : (t + (time - lastTime) / 4000) % 1
        lastTime = time
        renderer.animate(animateIso, t)
      } else if (lastTime !== undefined) {
        lastTime = undefined
        renderer.animate(undefined)
      }
      renderer.frame(time)
      const place = renderer.place.inside
      if (inside && place !== lastPlace) onmoved?.()
      lastPlace = place
    }

    const resizeObserver = new ResizeObserver(([entry]) => {
      const dpr = window.devicePixelRatio
      // Safari doesn't report device pixels.
      const box = entry.devicePixelContentBoxSize?.[0]
      const width = box?.inlineSize ?? Math.round(entry.contentRect.width * dpr)
      const height = box?.blockSize ?? Math.round(entry.contentRect.height * dpr)
      renderer?.resize(width, height, dpr)
    })

    let unmounted = false
    Renderer.create(canvas, quality).then(r => {
      if (unmounted) return r.dispose()
      r.onstatus = status => onstatus?.(status)
      r.handles.onchange = gens => ongens?.(gens)
      r.handles.ondone = before => ondragged?.(before)
      if (insideView) r.insideView = insideView
      renderer = r
      resizeObserver.observe(canvas)
      id = requestAnimationFrame(frame)
    }, (e: Error) => error = e.message)

    return () => {
      unmounted = true
      cancelAnimationFrame(id)
      resizeObserver.disconnect()
      renderer?.dispose()
    }
  })
</script>

<div class="tree">
  <canvas bind:this={canvas} tabindex="-1"></canvas>
  {@render children?.()}
  {#if error}
    <p>{error}</p>
  {/if}
</div>

<style>
  /* The largest square that fits in the container. */
  .tree {
    position: relative;
    width: min(100cqw, 100cqh);
    height: min(100cqw, 100cqh);
  }

  canvas {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: none;
    outline: none;
  }

  p {
    position: absolute;
    inset: 0;
    display: grid;
    place-content: center;
    margin: 0;
    text-align: center;
  }
</style>
