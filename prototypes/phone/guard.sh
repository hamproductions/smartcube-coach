#!/bin/bash
# Refuses a heavy step below 10 GB of free disk or above 4 GB of swap in use.
free=$(df -g / | awk 'NR==2 {print $4}')
swap=$(sysctl -n vm.swapusage | sed -E 's/.*used = ([0-9]+).*/\1/')
[ "$free" -ge 10 ] && [ "$swap" -lt 4096 ] || { echo "guard: ${free} GB free, ${swap} MB swap in use" >&2; exit 75; }
exec "$@"
