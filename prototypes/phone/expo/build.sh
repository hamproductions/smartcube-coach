#!/bin/bash
# Builds the Expo prototype, keeps the full log in results/raw and runs a short trial.
cd "$(dirname "$0")"
./build-mac.sh > ../results/raw/expo-build.txt 2>&1
code=$?
grep -E " error:|FAILED|ambiguous|apps/" ../results/raw/expo-build.txt | grep -v ERR_ | cut -c1-260 | sort -u | tail -20
echo "build exit $code"
exit $code
