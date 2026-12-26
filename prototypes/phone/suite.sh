#!/bin/bash
# All versions: 30 s at normal speed, the whole stream at double speed (36 s), five cold starts. About 7 minutes of an idle Mac in total. Finished runs are skipped, so it can be repeated.
cd "$(dirname "$0")"
run() { [ -f "results/$2.json" ] || ./when-idle.sh python3 measure.py "$@" | grep -E 'label|median|Start|rejected|numbers|no result'; }
[ -f results/calibration.txt ] || ./when-idle.sh bash -c 'BENCH_CALIBRATE=1 BENCH_CAMERA=window BENCH_OUT=results/raw/calibration.json expo/apps/native.app/Contents/MacOS/CubeNative 2>&1 | grep camera | tee results/raw/calibration.txt'
[ -s results/raw/calibration.txt ] && cp results/raw/calibration.txt results/calibration.txt
for pass in 1 2; do
  for entry in expo/apps/native.app:native shell/apps/minimal.app:shell-minimal shell/apps/instant.app:shell-instant shell/apps/real.app:shell-real; do
    app=${entry%%:*} label=${entry##*:}
    run "$app" "$label-normal" 1 30
    run "$app" "$label-fast" 2 36
    for start in 1 2 3 4 5; do run "$app" "$label-start-$start" 1 3; done
  done
done
echo "suite finished: $(ls results/*.json | wc -l) result files"
