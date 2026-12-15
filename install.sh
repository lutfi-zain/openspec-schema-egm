#!/usr/bin/env bash
set -euo pipefail

usage='Usage: bash install.sh [--local | --global | -g] [--force] (default: global)'
scope=
force=
for arg in "$@"; do
  case "$arg" in
    --local|--global|-g)
      if [[ -n $scope ]]; then echo "$usage" >&2; exit 1; fi
      scope=$arg ;;
    --force) force=1 ;;
    --help|-h) echo "$usage"; exit 0 ;;
    *) echo "$usage" >&2; exit 1 ;;
  esac
done
set --
if [[ $scope != --local ]]; then set -- --global; fi
if [[ -n $force ]]; then set -- "$@" --force; fi

# Prefer this checkout. A script read from stdin must never run a CLI from cwd.
if [[ -n ${BASH_SOURCE[0]:-} ]]; then
  dir=$(CDPATH= cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
  if [[ -f $dir/bin/cli.js && -f $dir/src/install.js ]]; then
    exec node "$dir/bin/cli.js" "$@"
  fi
fi

# Piped or standalone script: use only the matching published package.
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
npm install --prefix "$tmp" --ignore-scripts --no-audit --no-fund --no-save openspec-schema-egm@2.0.1
node "$tmp/node_modules/openspec-schema-egm/bin/cli.js" "$@"
