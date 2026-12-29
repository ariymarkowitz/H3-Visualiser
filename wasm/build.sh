#!/bin/sh
# Rebuilds src/lib/core/h3_core.wasm. Needs Rust with the wasm32 target:
#   rustup target add wasm32-unknown-unknown
set -e
cd "$(dirname "$0")"
cargo build --release --lib --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/h3_core.wasm ../src/lib/core/h3_core.wasm
