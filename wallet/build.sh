#!/bin/sh
# Builds the wallet for the browser from the protocol's own wallet core, at the
# commit named in PROTOCOL. Needs cargo with the wasm32-unknown-unknown target.
#   sh wallet/build.sh [folder of a checkout of budlum-xyz/budlum]
set -eu
here=$(cd "$(dirname "$0")" && pwd); cd "$here"; commit=$(cat PROTOCOL); cargo=${CARGO:-cargo}
if [ -n "${1:-}" ]; then rm -rf .protocol; ln -s "$(cd "$1" && pwd)" .protocol; fi
if [ ! -e .protocol ]; then git init -q .protocol; git -C .protocol fetch -q --depth 1 https://github.com/budlum-xyz/budlum "$commit"; git -C .protocol checkout -q FETCH_HEAD; fi
[ "$(git -C .protocol rev-parse HEAD)" = "$commit" ] || { echo "the protocol in wallet/.protocol is not at $commit" >&2; exit 1; }
target=${CARGO_TARGET_DIR:-$here/target}; version=$(grep -A1 '^name = "wasm-bindgen"' Cargo.lock | tail -1 | cut -d'"' -f2)
"$cargo" test --release --locked --lib
"$cargo" build --release --locked --target wasm32-unknown-unknown
bindgen=${WASM_BINDGEN:-wasm-bindgen}; "$bindgen" --version | grep -q "$version" || { echo "wasm-bindgen-cli $version is needed: cargo install wasm-bindgen-cli --version $version" >&2; exit 1; }
out=../site/src/wallet/pkg; rm -rf "$out"; mkdir -p "$out"
"$bindgen" --target web --omit-default-module-path --out-dir "$out" --out-name wallet "$target/wasm32-unknown-unknown/release/budlum_xyz_wallet.wasm"
${WASM_OPT:-npx --yes binaryen@125 wasm-opt} -O3 --enable-bulk-memory --enable-nontrapping-float-to-int --enable-sign-ext --enable-mutable-globals --enable-reference-types --enable-multivalue "$out/wallet_bg.wasm" -o "$out/wallet.wasm"
rm "$out/wallet_bg.wasm" "$out/wallet_bg.wasm.d.ts"; ls -l "$out"
