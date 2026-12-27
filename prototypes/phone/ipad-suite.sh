#!/bin/bash
# Measures bench builds on a real iPad or iPhone: 30 s at normal speed, 36 s at double speed, five cold starts. Finished runs are skipped. Usage: ipad-suite.sh <device id> <app>:<label>...
cd "$(dirname "$0")"
export BENCH_DEVICE=$1; shift
run() { [ -f "results/$2.json" ] || python3 measure.py "$@" | grep -E 'label|median|p95|Shown|Start|rejected|numbers'; }
for entry in "$@"; do
  app=${entry%%:*} label=ipad-${entry##*:}
  xcrun devicectl device uninstall app --device "$BENCH_DEVICE" net.hamsan.cubeshell.bench >/dev/null 2>&1
  xcrun devicectl device install app --device "$BENCH_DEVICE" "$app" 2>&1 | grep -iE "error" && exit 1
  run "$app" "$label-normal" 1 30
  run "$app" "$label-fast" 2 36
  for start in 1 2 3 4 5; do run "$app" "$label-start-$start" 1 3; done
done
