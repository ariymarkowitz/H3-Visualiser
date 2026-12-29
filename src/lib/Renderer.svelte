<script lang="ts" module>
  import type { Snippet } from 'svelte'
  import type { RGB, Status } from './gpu/renderer'

  export type RendererProps = {
    // Largest size, in CSS pixels.
    size: number
    depth: number
    gens: CMat[]
    // For each isometry in gens, the colors of it and its inverse.
    rawColors: string[][]
    letterColors: string[][]
    limitSet: LimitSetMode
    translucent: boolean
    // Shown only if one is found.
    showDomain: boolean
    animateIso?: CMat
    onstatus?: (status: Status) => void
    // Laid over the picture.
    children?: Snippet
  }

  export type LimitSetMode = 'off' | 'plain' | 'colored'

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
  import { Renderer } from './gpu/renderer'
  import { mId, mpow, type CMat } from './math/math'
  import { getTheme } from '../style/themes/themes.svelte'

  let { size, depth, gens, rawColors, letterColors, limitSet, translucent, showDomain, animateIso, onstatus, children }: RendererProps = $props()

  let canvas: HTMLCanvasElement
  let renderer: Renderer | undefined = $state.raw()
  let error: string | undefined = $state()

  $effect(() => renderer?.setGroup(gens, depth))

  $effect(() => {
    const theme = getTheme()
    renderer?.setLook({
      background: parseColor(theme.ui.background),
      foreground: parseColor(theme.canvas.foreground),
      axes: theme.canvas.axisColors.map(parseColor),
      generators: rawColors.flat().map(parseColor),
      letters: letterColors.flat().map(parseColor),
      limitSet,
      translucent,
      domain: showDomain ? parseColor(theme.canvas.domainColor) : undefined,
    })
  })

  onMount(() => {
    let id: number
    let t = 0
    let lastTime: number | undefined

    function frame(time: number) {
      id = requestAnimationFrame(frame)
      if (!renderer) return
      if (animateIso) {
        t = lastTime === undefined ? 0 : (t + (time - lastTime) / 4000) % 1
        lastTime = time
        renderer.setTransform(mpow(animateIso, t))
      } else if (lastTime !== undefined) {
        lastTime = undefined
        renderer.setTransform(mId())
      }
      renderer.frame(time)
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
    Renderer.create(canvas).then(r => {
      if (unmounted) return r.dispose()
      r.onstatus = status => onstatus?.(status)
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

<div class="tree" style:max-width={`${size}px`}>
  <canvas bind:this={canvas}></canvas>
  {@render children?.()}
  {#if error}
    <p>{error}</p>
  {/if}
</div>

<style>
  .tree {
    position: relative;
    width: 100%;
    aspect-ratio: 1;
  }

  canvas {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: none;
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
