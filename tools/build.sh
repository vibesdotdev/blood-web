#!/bin/sh
# Builds Blood's own compiler as WebAssembly, and puts it in dist with the standard library it checks
# against. Takes a few minutes, so it only does so again when something it is made from has changed.
set -eu

cd "$(dirname "$0")/.."
root=$PWD
version=$(node -p 'require("./package.json").blood.version')
commit=$(node -p 'require("./package.json").blood.commit')
toolchain=$HOME/.blood/toolchains/v$version
export PATH="$toolchain:$PATH"
dist=$root/dist
made=$version-$(cat "$0" tools/pack.js package-lock.json tools/wasm-ld compiler/* | sha256sum | cut -c1-16)

if [ -f "$dist/files.js" ] && grep -q "'$made'" "$dist/files.js"; then
	exit 0
fi

# The compiler's sources, with our few changes. The library and the module get a workspace each: one
# that has just built a library takes that for its own and no longer sees the finished one.
work=$root/out
src=$work/src
if [ ! -d "$src/.git" ]; then
	git init -q "$src"
	git -C "$src" sparse-checkout set --no-cone /compiler/ /std/ /pkg/binfmt/ /pkg/core/ /pkg/diff/ /pkg/verify/
fi
git -C "$src" fetch -q --depth 1 --filter=blob:none https://github.com/anomalyco/blood.git "refs/tags/v$version"
[ "$(git -C "$src" rev-parse FETCH_HEAD)" = "$commit" ] || { echo "build: v$version isn't commit $commit, which package.json names" >&2; exit 1; }
git -C "$src" checkout -q -f FETCH_HEAD
git -C "$src" apply "$root/compiler/blood.patch"
[ ! -d "$work/std" ] || chmod -R u+w "$work/std"
rm -rf "${work:?}/library" "${work:?}/module" "${work:?}/std"
mkdir "$work/library" "$work/module"
mv "$src/std" "$work/library/"
mv "$src/compiler" "$src/pkg" "$work/module/"
mkdir -p "$work/module/compiler/web" "$work/module/bloodweb"
cp compiler/check.blood "$work/module/compiler/web/"
cp compiler/abi.blood compiler/package.blood "$work/module/bloodweb/"
echo 'Workspace { members: ["std"] }' > "$work/library/workspace.blood"
echo 'Workspace { members: ["compiler", "pkg/**", "bloodweb"] }' > "$work/module/workspace.blood"

# Native functions that a check never calls stay imports, which src/compiler.js answers.
printf '#!/bin/sh\nexec "%s" "$@" --allow-undefined\n' "$root/tools/wasm-ld" > "$work/ld"
chmod +x "$work/ld"

# The module is compiled with the changed library, but checks code against the released one.
(cd "$work/library" && blood build --std-store "$work/std")
(cd "$work/module" && BLOOD_STD_STORE=$work/std BLOOD_WASM_LD=$work/ld BLOOD_OBJ_CACHE=0 \
	blood build bloodweb --target wasm32-unknown-unknown --emit cdylib -o "$work/compiler.wasm")

node tools/pack.js "$work/compiler.wasm" "$toolchain" "$made"
