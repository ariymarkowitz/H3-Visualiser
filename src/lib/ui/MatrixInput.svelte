<script lang="ts" module>
  import { type CMat } from '../math/math'
  import ComplexInput from './ComplexInput.svelte'
</script>

<script lang="ts">
  type MatrixInputProps = {
    value: CMat
    // The entry that is selected, if any.
    selected?: number
    onfocus?: (index: number) => void
    onkeydown?: (index: number, e: KeyboardEvent) => void
  }
  let { value = $bindable(), selected, onfocus, onkeydown }: MatrixInputProps = $props()
</script>

<div class="matrix-input-container">
  <div class="matrix-bracket"></div>
  <div class="matrix-input">
    {#each [0, 1, 2, 3] as i}
      <ComplexInput
        bind:value={value[i]}
        class={{ selected: selected === i }}
        onfocus={() => onfocus?.(i)}
        onkeydown={e => onkeydown?.(i, e)}
      />
    {/each}
  </div>
  <div class="matrix-bracket"></div>
</div>

<style>
  .matrix-input-container {
    display: flex;
    gap: 0.5em;
    align-items: center;
  }

  .matrix-input :global {
    display: inline-grid;
    grid-template-columns: repeat(2, 1fr);
    grid-template-rows: repeat(2, 1fr);
    gap: 3px;
    width: var(--matrix-width);
    height: var(--matrix-height);

    input {
        background: none;
        color: inherit;
        border: 1px dashed var(--ui-border);
        padding: 2px;
        text-align: center;
      }

    input:focus, input.selected {
      border-color: var(--ui-focusBorder);
    }
  }

  .matrix-bracket {
    width: 6px;
    height: calc(var(--matrix-height) + 10px);
    border: 2px solid var(--ui-thickBorder);
    border-radius: 1px;
    box-sizing: border-box;

    &:first-child {
      border-right: none;
      margin-right: -2px;
      margin-left: 2px;
    }
    &:last-child {
      border-left: none;
      margin-left: -2px;
      margin-right: 2px;
    }
  }
</style>
