<script lang="ts">
  import { untrack } from 'svelte'
  import { makedet1, mIsSingular, type CMat, type Complex } from './lib/math/math'
  import MatrixInput from './lib/ui/MatrixInput.svelte'
  import MenuButton from './lib/ui/MenuButton.svelte'
  import PlaneInput from './lib/ui/PlaneInput.svelte'
  import StepperInput from './lib/ui/StepperInput.svelte'
  import { getTheme, setThemeByName, themes } from './style/themes/themes.svelte'
  import Renderer from './lib/Renderer.svelte'
  import type { DomainStyle, LimitSetColor, LimitSetVisibility, Status } from './lib/gpu/renderer'
  import { MAX_DEPTH, MIN_DEPTH, parseInitialState, serializeState } from './lib/urlState'
  import { examples, matchesExample } from './lib/examples'
  import { shareView, type View } from './lib/debug'
  import { useHistory, type Control } from './lib/history.svelte'
  import { usePlot } from './lib/plot.svelte'
  import { useActions } from './lib/actions.svelte'
  import type { Action } from './lib/core/core'

  let themeInput: string = $state(themes[0].name)
  $effect(() => setThemeByName(themeInput))

  const initial = parseInitialState()
  let depth: number = $state(initial.depth)
  let matrices: [CMat, CMat] = $state(initial.matrices)
  let showIso = $state(initial.showIso)

  let activeIdx = $derived([0, 1].filter(i => !mIsSingular(matrices[i])))
  let gens = $derived(activeIdx.map(i => matrices[i]))
  let shown = $derived(activeIdx.map(i => showIso[i]))
  let rawColors = $derived(activeIdx.map(i => getTheme().canvas.isometryColors[i]))
  let letterColors = $derived(activeIdx.map(i => getTheme().canvas.limitSetColors[i]))
  let limitSetColor: LimitSetColor = $state(initial.limitSetColor)
  let limitSetVisibility: LimitSetVisibility = $state(initial.limitSetVisibility)
  let domainStyle: DomainStyle = $state(initial.domainStyle)
  let inside = $state(initial.inside)
  let status: Status | undefined = $state()

  const guesses = {
    finite: 'Looks geometrically finite',
    singly: 'Looks geometrically infinite',
    doubly: 'Looks geometrically infinite',
    full: 'Looks geometrically infinite',
    part: 'Looks geometrically infinite',
    infinite: 'Looks geometrically infinite',
    'one end': 'Looks geometrically infinite',
  }
  const guessedLimitSets = {
    finite: undefined,
    singly: 'looks like part of the sphere',
    doubly: 'looks like the whole sphere',
    full: 'looks like the whole sphere',
    part: 'looks like part of the sphere',
    infinite: undefined,
    'one end': 'looks like the whole sphere',
  }
  // Those that can be counted.
  const degenerateEnds: Partial<Record<keyof typeof guesses, string>> = { singly: '1', doubly: '2', 'one end': '1' }

  const proofs = {
    jorgensen: 'breaks Jørgensen’s inequality',
    rotation: 'has a rotation of infinite order',
    translations: 'has translations with no common divisor',
    'fixed point': 'has arbitrarily short translations',
  }

  let showDetails = $state(false)
  let details: [string, string][] = $derived.by(() => {
    if (!status) return []
    if (status.proof) {
      return [['Reason', proofs[status.proof]]]
    }
    if (status.discrete) {
      return [...status.type?.details ?? [], ['Dirichlet domain', status.faces > 0 ? `${status.faces} faces` : 'whole ball']]
    }
    const limitSet = status.guess && guessedLimitSets[status.guess]
    const ends = status.guess && degenerateEnds[status.guess]
    return [
      ...ends ? [['Degenerate ends', ends] as [string, string]] : [],
      ...limitSet ? [['Limit set', limitSet] as [string, string]] : [],
      ['Dirichlet domain', status.outlined ? `unfinished at ${status.faces} faces` : 'none found'],
    ]
  })

  let isoFocus: { id: number; elt: number } | undefined = $state()

  let focusedComplex = $derived.by(() => {
    if (!isoFocus) return undefined
    return matrices[isoFocus.id][isoFocus.elt]
  })

  function setFocusedComplex(c: Complex) {
    if (!isoFocus) return
    matrices[isoFocus.id][isoFocus.elt] = c
  }

  let copiedUrlReference: string | undefined = $state()
  let urlReferenceCopied = $derived(copiedUrlReference !== undefined && copiedUrlReference === getUrlReference())

  function getUrlReference() {
    return serializeState({ depth, matrices, showIso, limitSetColor, limitSetVisibility, domainStyle, inside, insideView: picture?.getInsideView() })
  }

  function copyUrlReference() {
    const url = getUrlReference()
    navigator.clipboard.writeText(url).then(() => copiedUrlReference = url)
  }

  let animateIdx: number | undefined = $state()
  let animateIso = $derived(animateIdx === undefined ? undefined : matrices[animateIdx])

  function toggleAnimate(i: number) {
    animateIdx = animateIdx === i ? undefined : i
  }

  function setGens(next: CMat[]) {
    activeIdx.forEach((i, k) => matrices[i] = next[k])
  }

  const history = useHistory(() => matrices, to => {
    matrices = [to.matrices[0], to.matrices[1]]
    depth = to.depth ?? depth
    showIso = to.showIso ? [...to.showIso] : showIso
  }, () => !!document.activeElement?.closest('.matrix-input'))

  const actions = useActions(() => gens, path => {
    const [all, idx] = [$state.snapshot(matrices) as CMat[], activeIdx]
    history.follow(path.map(gens => ({ matrices: all.map((m, i) => idx.includes(i) ? gens[idx.indexOf(i)] : m) })))
  })
  const plot = usePlot(() => isoFocus && { matrices, ...isoFocus }, path => history.follow(path.map(matrices => ({ matrices }))))

  const finding = $derived(actions.finding || plot.moving)
  const running = $derived(finding || history.running)
  let actionList: { action: Action; name: string; enabled: boolean }[] = $derived([
    { action: 'pinch', name: 'Pinch tubes to cusps', enabled: !!status?.discrete },
    { action: 'drop', name: 'Drop to geometrically infinite', enabled: !!status?.discrete && gens.length === 2 },
    { action: 'simplify', name: 'Simplify generators', enabled: !!status && !status.proof && gens.length === 2 },
  ])

  function act(select: HTMLSelectElement) {
    const action = select.value as Action
    select.value = ''
    animateIdx = undefined
    actions.start(action)
  }

  function undo() {
    animateIdx = undefined
    // If it is still finding a path, nothing has changed yet.
    if (!finding) return history.undo()
    actions.stop()
    plot.cancel()
  }

  function redo() {
    animateIdx = undefined
    if (!finding) history.redo()
  }

  function togglePlaying() {
    animateIdx = undefined
    history.toggle()
  }

  const controls: Record<Control, { label: string; icon: string }> = {
    pause: { label: 'Pause', icon: 'M3 2h3v10h-3zM8 2h3v10h-3z' },
    resume: { label: 'Resume', icon: 'M3 1.5l9 5.5l-9 5.5z' },
    play: { label: 'Play', icon: 'M3 1.5l9 5.5l-9 5.5z' },
    reverse: { label: 'Play in reverse', icon: 'M11 1.5l-9 5.5l9 5.5z' },
  }
  const control = $derived(controls[history.control ?? 'play'])

  function undoKey(e: KeyboardEvent) {
    // Text that is being typed in has its own.
    if (!(e.metaKey || e.ctrlKey) || e.altKey || (e.target instanceof HTMLInputElement && e.target.type !== 'checkbox')) return
    const key = e.key.toLowerCase()
    if (key !== 'z' && key !== 'y') return
    e.preventDefault()
    if (key === 'y' || e.shiftKey) redo()
    else undo()
  }

  const entryActions = $derived.by(() => {
    if (!isoFocus) return []
    const { id, elt } = isoFocus
    return [
      plot.on ? { name: 'Hide plot', act: plot.hide } : { name: 'Plot where it isn’t discrete', act: plot.start },
      { name: 'Move to boundary', act: () => { animateIdx = undefined; plot.move(!!status?.guess && status.guess !== 'finite') } },
      { name: 'Make determinant 1', act: () => matrixMakeDeterminantOne(id, elt) },
    ]
  })

  let exampleName = $derived(examples.find(ex => matchesExample(ex, matrices))?.name ?? '')

  function loadExample(name: string) {
    const ex = examples.find(ex => ex.name === name)
    if (!ex) return
    actions.stop()
    plot.cancel()
    const before = $state.snapshot({ matrices, depth, showIso })
    history.change({ before, after: { matrices: structuredClone(ex.matrices), depth: ex.depth, showIso: [true, true] } })
  }

  function matrixMakeDeterminantOne(id: number, elt: number) {
    const result = makedet1(matrices[id], elt)
    if (!result) return
    history.settle()
    matrices[id][elt] = result
    history.settle()
  }

  let picture: Renderer | undefined = $state()
  if (import.meta.env.DEV) {
    $effect(() => {
      const read = () => ({
        settings: { matrices, showIso, depth, limitSetColor, limitSetVisibility, domainStyle, inside, theme: themeInput, animateIdx, status },
        place: picture!.getPlace(),
      })
      const load = (settings: View['settings']) => {
        ({ matrices, showIso, depth, limitSetColor, limitSetVisibility, domainStyle, inside, theme: themeInput, animateIdx } = settings as ReturnType<typeof read>['settings'])
      }
      return untrack(() => shareView(read, load, place => picture!.setPlace(place)))
    })
  }
</script>

<svelte:window onkeydown={undoKey} />

<main>
  <div class="render-container">
    <Renderer
      bind:this={picture}
      {gens} {rawColors} {letterColors} {shown} {depth} {limitSetColor} {limitSetVisibility} {domainStyle} {animateIso} {inside}
      insideView={initial.insideView}
      onmoved={() => copiedUrlReference = undefined}
      onstatus={s => status = s}
      ongens={setGens}
      ondragged={history.settle}
    >
      {#if status && gens.length > 0}
        <div class="status">
          {#if !inside}
            {status.edges.toLocaleString()} edges{status.truncated ? ' (limit reached)' : ''}<br>
          {/if}
          {#if status.discrete}
            {status.type?.name ?? 'Discrete'}
          {:else if status.proof}
            Not discrete
          {:else if status.imprecise}
            Matrix entries too large to tell<br>
            if the group is discrete
          {:else if status.guess}
            {guesses[status.guess]}
          {:else}
            Unknown (may not be discrete,<br>
            and the picture may be wrong)
          {/if}
          {#if details.length > 0}
            <details bind:open={showDetails}>
              <summary>Details</summary>
              <dl>
                {#each details as [label, value] (label)}
                  <dt>{label}</dt><dd>{value}</dd>
                {/each}
              </dl>
            </details>
          {/if}
        </div>
      {/if}
      {#if inside && status && !(status.discrete || status.outlined)}
        <div class="missing">
          {status.proof ? 'This group isn’t discrete, so it has no quotient to go inside.' : 'The inside view needs a Dirichlet domain, and none was found.'}
        </div>
      {/if}
    </Renderer>
  </div>
  <div class="sidebar">
    <div class="sidebar-row">
      <button disabled={!finding && !history.canUndo} onclick={undo}>Undo</button>
      <button disabled={finding || !history.canRedo} onclick={redo}>Redo</button>
      <button class="control" disabled={finding || !history.control} onclick={togglePlaying} aria-label={control.label} title={control.label}>
        <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true"><path d={control.icon} /></svg>
      </button>
    </div>
    {#each [0, 1] as i}
      <div class="sidebar-row">
      <input type="checkbox" id="isometry{i+1}" name="isometry{i+1}" bind:checked={showIso[i]} />
      <label for="isometry{i+1}">Isometry {i + 1}</label>
      <MatrixInput
        bind:value={matrices[i]}
        selected={isoFocus?.id === i ? isoFocus.elt : undefined}
        onfocus={elt => isoFocus = { id: i, elt }}
        onkeydown={(elt, e) => {
          if (e.key === 'd') {
            matrixMakeDeterminantOne(i, elt)
          }
        }}
      />
    </div>
    {/each}
    <div class="sidebar-row">
      <div class="row-center">
        <div class="entry-actions">
          <MenuButton label="Entry actions" items={entryActions} disabled={!isoFocus || running} title={isoFocus ? undefined : 'Select a matrix entry first'} />
        </div>
        <PlaneInput value={focusedComplex} onchange={setFocusedComplex} plot={plot.shown} message={plot.message} />
      </div>
    </div>
    <div class="sidebar-row">
      <label for="example">Example</label>
      <select id="example" value={exampleName} onchange={e => loadExample(e.currentTarget.value)}>
        <option value="" disabled>Choose an example</option>
        {#each examples as example}
          <option>{example.name}</option>
        {/each}
      </select>
    </div>
    <div class="actions">
      <div class="sidebar-row">
        <label for="action">Action</label>
        <select id="action" value="" disabled={running} onchange={e => act(e.currentTarget)}>
          <option value="" disabled hidden>Choose an action</option>
          {#each actionList as { action, name, enabled } (action)}
            <option value={action} disabled={!enabled}>{name}</option>
          {/each}
        </select>
      </div>
      <div class="info" role="status">{actions.message ?? ''}</div>
    </div>
    <div class="view">
      <div class="tabs" role="tablist" aria-label="View">
        <button id="tab-outside" role="tab" aria-selected={!inside} aria-controls="view-outside" onclick={() => inside = false}>Outside</button>
        <button id="tab-inside" role="tab" aria-selected={inside} aria-controls="view-inside" onclick={() => inside = true}>Inside</button>
      </div>
      <div class="view-options">
        <div class="view-tab" class:hidden={inside} id="view-outside" role="tabpanel" aria-labelledby="tab-outside">
          <div class="sidebar-row">
            <label for="depth">Depth</label>
            <StepperInput id="depth" bind:value={depth} min={MIN_DEPTH} max={MAX_DEPTH} />
          </div>
          <div class="sidebar-row">
            <label class="field">
              Limit set colour
              <select bind:value={limitSetColor}>
                <option value="plain">Plain</option>
                <option value="generator">By generator</option>
              </select>
            </label>
            <label class="field">
              Limit set visibility
              <select bind:value={limitSetVisibility}>
                <option value="none">None</option>
                <option value="partial">Partial</option>
                <option value="full">Full</option>
              </select>
            </label>
          </div>
          <div class="sidebar-row">
            <label for="domain">Dirichlet domain{!status || status.discrete ? '' : status.outlined ? ' (approx.)' : ' (none)'}</label>
            <select id="domain" bind:value={domainStyle}>
              <option value="none">None</option>
              <option value="plain">Plain</option>
              <option value="colored">Coloured</option>
            </select>
          </div>
          <div class="sidebar-row">
            {#each [0, 1] as i}
              <button onclick={() => toggleAnimate(i)}>
                {animateIdx === i ? "Stop animation" : `Animate! (${i + 1})`}
              </button>
            {/each}
          </div>
        </div>
        <div class="view-tab" class:hidden={!inside} id="view-inside" role="tabpanel" aria-labelledby="tab-inside">
          <dl class="controls">
            <dt>Look</dt><dd>Drag</dd>
            <dt>Move</dt><dd>Scroll, pinch, WASD or arrows</dd>
            <dt>Up, down</dt><dd>E, Q</dd>
            <dt>Reset</dt><dd>R</dd>
          </dl>
        </div>
      </div>
    </div>
    <div class="sidebar-row">
      <button onclick={copyUrlReference}>
        {urlReferenceCopied ? "URL reference copied" : "Copy URL reference"}
      </button>
    </div>
    <div class="sidebar-row">
      <label for="theme">Theme</label>
      <select id="theme" bind:value={themeInput}>
        {#each themes as theme}
          <option>{theme.name}</option>
        {/each}
      </select>
    </div>
    <div class="sidebar-row">
      <a href="https://github.com/ariymarkowitz/H3-Visualiser" class="github" draggable=false target="_blank" rel="noopener noreferrer">
        <img src="{getTheme().ui.githubImage}" alt="" width="16" height="16" draggable=false />
        View source on GitHub
      </a>
    </div>
  </div>
</main>

<style>
input[type='checkbox'][name='isometry1']:checked::before {
  background-color: var(--isometry-1);
}

input[type='checkbox'][name='isometry2']:checked::before {
  background-color: var(--isometry-2);
}

/* The page itself never scrolls, so the picture is always in view. */
main {
  display: flex;
  justify-content: center;
  flex-direction: row;
  height: 100vh;
  height: 100dvh;

  @media screen and (max-width: 600px) {
    flex-direction: column;
    justify-content: flex-start;
  }
}

.render-container {
  container-type: size;
  flex: 0 1 min(800px, 100vh);
  min-width: 0;

  display: grid;
  place-content: center;

  @media screen and (max-width: 600px) {
    flex: none;
    height: min(100vw, 50vh);
  }
}

.sidebar {
  flex: none;
  width: var(--sidebar-width);
  box-sizing: border-box;
  overflow-y: auto;
  padding: 10px 14px 10px 10px;

  display: flex;
  flex-direction: column;
  gap: var(--row-gap);

  /* Centred if there is room, without cutting off the top if there isn't. */
  > .sidebar-row:first-child {
    margin-top: auto;
  }
  > .sidebar-row:last-child {
    margin-bottom: auto;
  }

  @media screen and (max-width: 600px) {
    flex: 1;
    min-height: 0;
    width: auto;
  }
}

.sidebar-row {
  display: flex;
  flex-direction: row;
  flex-shrink: 0;
  white-space: nowrap;
  gap: var(--item-gap);
  align-items: center;

  .row-center {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--item-gap);
  }

  .entry-actions {
    width: var(--plane-size);
  }

  .field {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: var(--label-gap);
  }
}

/* The same width whichever icon it has. */
.control {
  flex: none;
  align-self: stretch;
  width: 42px;
  padding: 0;
  display: grid;
  place-content: center;

  svg {
    fill: currentColor;
  }
}

/* There is always room for a line of text, so that nothing moves when there is some. */
.actions {
  flex-shrink: 0;

  .info {
    margin-top: var(--label-gap);
    min-height: 1.4em;
    line-height: 1.4;
    text-align: center;
    opacity: 0.7;
  }
}

.view {
  flex-shrink: 0;
}

.tabs {
  display: flex;
  /* The tabs overlap the top of the box, so that the open one can cover the line there. */
  margin-bottom: -1px;

  button {
    flex: 1;
    cursor: pointer;
    border-bottom: none;
    border-radius: 0;
    color: color-mix(in srgb, var(--ui-textColor) 65%, transparent);
    &:first-child {
      border-top-left-radius: 4px;
    }
    &:last-child {
      border-top-right-radius: 4px;
    }
    /* There is only one line between them. */
    &[aria-selected='false'] {
      border-color: var(--ui-lightBorder);
      &:first-child {
        border-right: none;
      }
      &:last-child {
        border-left: none;
      }
    }
    &[aria-selected='true'] {
      position: relative;
      color: inherit;
      background-color: var(--ui-background);
    }
  }
}

/* The options for each view are on top of each other, so that nothing moves when changing between them. */
.view-options {
  display: grid;
  padding: 12px;
  border: 1px solid var(--ui-border);
  border-radius: 0 0 4px 4px;
}

.view-tab {
  grid-area: 1 / 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--row-gap);

  &.hidden {
    visibility: hidden;
  }
}

.controls {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: var(--item-gap);
  margin: 0;

  dt {
    opacity: 0.7;
  }
  dd {
    margin: 0;
  }
}

.status {
  position: absolute;
  top: 10px;
  left: 10px;
  pointer-events: none;
  font-size: 12px;
  line-height: 1.5;
  padding: 6px 10px;
  border-radius: 6px;
  /* Keeps it readable where it overlaps the picture. */
  background-color: color-mix(in srgb, var(--ui-background) 80%, transparent);

  @media screen and (max-width: 600px) {
    font-size: 11px;
  }
}

.missing {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  pointer-events: none;
}

.status summary {
  width: fit-content;
  pointer-events: auto;
  cursor: pointer;
}

.status dl {
  display: grid;
  grid-template-columns: auto auto;
  justify-content: start;
  gap: 0 10px;
  margin: 0;
}

.status dt {
  opacity: 0.7;
}

.status dd {
  margin: 0;
}

.github {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 auto;
  color: inherit;
  text-decoration: none;
  opacity: 0.6;
  user-select: none;
  &:hover {
    opacity: 1;
    text-decoration: underline;
  }
}
</style>
