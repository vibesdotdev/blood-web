#!/bin/sh
# Installs the Blood version that this package contains. Its installer checks the download.
set -eu
cd "$(dirname "$0")/.."
version=$(node -p 'require("./package.json").blood.version')
if [ ! -x "$HOME/.blood/toolchains/v$version/blood" ]; then
	installer=$(mktemp)
	trap 'rm -f "$installer"' EXIT
	curl -fsSL --retry 3 -o "$installer" "https://raw.githubusercontent.com/anomalyco/blood/v$version/tools/install/install.sh"
	sh "$installer" --version "$version"
fi
"$HOME/.blood/toolchains/v$version/blood" --version
