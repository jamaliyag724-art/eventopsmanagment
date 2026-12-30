#!/usr/bin/env bash
set -euo pipefail

if { [[ -f /etc/NIXOS ]] || { [[ -r /etc/os-release ]] && grep -q '^ID=nixos$' /etc/os-release; }; } \
  && command -v nix >/dev/null 2>&1 \
  && [[ -z "${PRISMA_SCHEMA_ENGINE_BINARY:-}" ]]; then
  nix shell nixpkgs#prisma-engines -c bash -c \
    'PRISMA_SCHEMA_ENGINE_BINARY="$(command -v schema-engine)" ./node_modules/.bin/prisma generate'
else
  ./node_modules/.bin/prisma generate
fi