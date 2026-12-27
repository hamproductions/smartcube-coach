#!/bin/bash
# chrome.sh <page> <label> [speed] [seconds]: the same page in headless Chrome, timed inside the page.
set -euo pipefail
cd "$(dirname "$0")"
page=$1 label=$2 speed=${3:-1} seconds=${4:-40} session=cube-phone port=4391
python3 -m http.server $port --bind 127.0.0.1 --directory "shell/dist/$page" >/dev/null 2>&1 &
server=$!
export AGENT_BROWSER_ARGS="--use-mock-keychain,--password-store=basic,--mute-audio"
trap 'agent-browser --session $session close >/dev/null 2>&1 || true; kill $server' EXIT
until curl -sf "http://127.0.0.1:$port/$page.html" -o /dev/null; do sleep 0.2; done
agent-browser --session $session open "http://127.0.0.1:$port/$page.html?speed=$speed&seconds=$seconds" >/dev/null
agent-browser --session $session get url
for _ in $(seq 1 $((seconds + 40))); do
  sleep 1
  [ "$(agent-browser --session $session eval 'document.title')" = '"BENCH_DONE"' ] && break
done
agent-browser --session $session eval 'globalThis.benchResult ?? document.title' > "results/raw/$label.chrome.json"
python3 chrome.py "$label" "$speed"
