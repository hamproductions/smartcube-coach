#!/bin/bash
# when-idle.sh <command...>: test windows come to the front, so run only after 2 minutes without keyboard or mouse. Gives up after 100 minutes.
idle() { ioreg -c IOHIDSystem | awk '/HIDIdleTime/ {print int($NF/1e9); exit}'; }
for _ in $(seq 1 600); do
  [ "$(idle)" -ge 120 ] && exec ~/.awesome-agent/meta/heavy "$@"
  sleep 10
done
echo "the Mac was never idle" >&2; exit 75
