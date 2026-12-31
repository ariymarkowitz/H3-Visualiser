#!/bin/sh
# Rebuilds src/lib/core/h3_core.wasm. Needs Rust with the wasm32 target:
#   rustup target add wasm32-unknown-unknown
set -e
cd "$(dirname "$0")"
# Rust puts the paths of some source files in it, so this leaves out where the home folder is.
cargo build --release --lib --target wasm32-unknown-unknown \
  --config "target.wasm32-unknown-unknown.rustflags=['--remap-path-prefix=$HOME=~']"
cp target/wasm32-unknown-unknown/release/h3_core.wasm ../src/lib/core/h3_core.wasm
