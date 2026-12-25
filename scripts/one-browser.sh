#!/bin/bash
# Only one test browser for this project at a time. Usage: scripts/one-browser.sh <session> bash my-check.sh
# Waits for its turn, runs the check, and always closes the session afterwards.
session=$1; shift
export AGENT_BROWSER_ARGS="--use-mock-keychain,--password-store=basic,--mute-audio"
exec lockf -k -t 600 /tmp/smartcube-coach-browser.lock bash -c '"$@"; code=$?; agent-browser --session "$0" close >/dev/null 2>&1; exit $code' "$session" "$@"
