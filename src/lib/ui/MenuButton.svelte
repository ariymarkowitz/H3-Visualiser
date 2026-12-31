<script lang="ts" module>
  export interface MenuItem {
    name: string
    act: () => void
  }
</script>

<script lang="ts">
  type Props = {
    label: string
    items: MenuItem[]
    disabled?: boolean
    title?: string
  }
  let { label, items, disabled = false, title }: Props = $props()

  let open = $state(false)
  let container: HTMLDivElement
  let button: HTMLButtonElement
  let menu: HTMLDivElement | undefined = $state()

  // For moving through it with the keyboard.
  $effect(() => {
    if (open) (menu?.firstElementChild as HTMLElement | null)?.focus()
  })
  $effect(() => {
    if (disabled) open = false
  })

  function choose(item: MenuItem) {
    open = false
    button.focus()
    item.act()
  }

  function onkeydown(e: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (!open) {
      if (step === undefined || disabled) return
      open = true
    } else if (step !== undefined) {
      const all = [...menu!.children] as HTMLElement[]
      const at = all.indexOf(document.activeElement as HTMLElement)
      all[(at + step + all.length) % all.length].focus()
    } else if (e.key === 'Escape') {
      open = false
      button.focus()
    } else return
    // The arrow keys also move the camera.
    e.preventDefault()
    e.stopPropagation()
  }

  const isOutside = (target: EventTarget | null) => target instanceof Node && !container.contains(target)
</script>

<svelte:window onpointerdown={e => { if (isOutside(e.target)) open = false }} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="menu-button" bind:this={container} {onkeydown} onfocusout={e => { if (isOutside(e.relatedTarget)) open = false }}>
  <button bind:this={button} {disabled} {title} aria-haspopup="menu" aria-expanded={open} onclick={() => open = !open}>
    {label}
    <svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 1l4 4 4-4" /></svg>
  </button>
  {#if open}
    <div class="menu" role="menu" aria-label={label} bind:this={menu}>
      {#each items as item (item.name)}
        <button role="menuitem" tabindex="-1" onclick={() => choose(item)}>{item.name}</button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .menu-button {
    position: relative;

    > button {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
  }

  svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.3;
  }

  .menu {
    position: absolute;
    z-index: 1;
    top: calc(100% + 4px);
    left: 0;
    min-width: 100%;
    box-sizing: border-box;
    padding: 4px;
    border: 1px solid var(--ui-border);
    border-radius: 4px;
    background-color: var(--ui-background);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);

    button {
      display: block;
      border: none;
      text-align: left;

      &:hover, &:focus {
        outline: none;
        background-color: color-mix(in srgb, var(--ui-textColor) 12%, transparent);
      }
    }
  }
</style>
