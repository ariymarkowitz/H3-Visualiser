# H3 Visualiser

A web app that draws 2-generated subgroups of SL(2, ℂ) in hyperbolic 3-space, with Svelte 5, TypeScript, WebGPU, and Rust compiled to WebAssembly.

**The full documentation is in [docs/reference.md](docs/reference.md)**: what each control does, how it works, and which file does what. Keep it up to date when any of that changes. The README is a tutorial for people, so it doesn't need every detail.

## Commands

- `npm run dev` starts the dev server.
- `npm run check` checks the types. Use this rather than running `svelte-check` directly, which misses some errors.
- `npm run build:wasm` rebuilds `src/lib/core/h3_core.wasm`. Run it after any change in `wasm/src/`, and commit the result with the change.
- `npm run test:wasm` runs the Rust tests. They take a few minutes. For one of them, add its name: `npm run test:wasm -- sky_by_a_cusp`.

## Good to know

- There are no tests for the interface or the shaders, so check changes to them in a browser with WebGPU.
- Browsers can report shader errors as console warnings, with only a black picture to show for it. Some ordinary names, such as `from`, are reserved in WGSL.
- Some constants and structs are in both Rust or TypeScript and WGSL. Comments starting with 'Matches' say where the other one is.
