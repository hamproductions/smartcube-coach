#!/bin/bash
# when-idle.sh <command...>: test windows come to the front, so run only after 2 minutes without keyboard or mouse, checked again once the heavy slot is free. Gives up after 100 minutes.
idle() { ioreg -c IOHIDSystem | awk '/HIDIdleTime/ {print int($NF/1e9); exit}'; }
if [ "$1" = --now ]; then shift; [ "$(idle)" -ge 120 ] || exit 76; exec "$@"; fi
self=$(cd "$(dirname "$0")" && pwd)/when-idle.sh
for _ in $(seq 1 600); do
  if [ "$(idle)" -ge 120 ]; then
    ~/.awesome-agent/meta/heavy "$self" --now "$@"; code=$?
    [ $code = 76 ] || [ $code = 75 ] || exit $code
  fi
  sleep 10
done
echo "the Mac was never idle" >&2; exit 75
