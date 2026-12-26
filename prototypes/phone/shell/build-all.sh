#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
trap '(cd ../../.. && bunx panda codegen --silent)' EXIT
(cd ../../.. && NODE_ENV=production bunx panda codegen --silent)
pages=("$@")
[ $# -gt 0 ] || pages=(minimal real instant)
for page in "${pages[@]}"; do
  (cd ../../.. && NODE_ENV=production bunx vite build --config prototypes/phone/shell/vite.config.ts --mode "$page" --logLevel warn)
  ./build-mac.sh "$page"
done
