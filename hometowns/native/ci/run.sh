#!/bin/bash
# Follows the test build's log and takes the pictures it asks for. run.sh ios|android <folder>
set -u; out=$2; mkdir -p "$out"; log="$out/log.txt"; : > "$log"
if [ "$1" = ios ]; then
  xcrun simctl launch --console-pty booted com.hoptowns.app > "$log" 2>&1 &
  snap() { xcrun simctl io booted screenshot "$out/$1.png" >/dev/null 2>&1; }
else
  adb logcat -c; adb logcat 'Capacitor/Console:V' 'AndroidRuntime:E' '*:S' > "$log" 2>&1 &
  adb shell am start -n com.hoptowns.app/.MainActivity
  snap() { adb exec-out screencap -p > "$out/$1.png"; }
fi
seen=0
for _ in $(seq 1 ${LIMIT:-1400}); do
  while read -r name; do snap "$name"; echo "took $name"; done < <(grep -a -o 'HOPTEST SHOT [a-z0-9-]*' "$log" | awk '{print $3}' | tail -n +$((seen + 1)))
  seen=$(grep -a -c 'HOPTEST SHOT' "$log")
  grep -a -q 'HOPTEST DONE' "$log" && break
  # An emulator that is gone does not come back: stop here
  if [ "$1" = android ] && ! adb get-state >/dev/null 2>&1; then gone=$((${gone:-0} + 1)); [ $gone -ge 15 ] && { echo 'THE EMULATOR IS GONE'; break; }; else gone=0; fi
  # The iPhone may still ask about the photos: press "Allow Full Access"
  [ "$1" = ios ] && grep -a -q 'HOPTEST asking' "$log" && ! grep -a -q 'HOPTEST found' "$log" && { asked=$((${asked:-0} + 1)); [ $((asked % 15)) = 12 ] && [ $asked -lt 80 ] && { echo 'pressing Allow'; idb ui tap 217 736 2>&1 | tail -2; }; }
  sleep 1
done
snap last
grep -a 'HOPTEST\|FATAL\|rror\|warn\|video:' "$log" | cut -c1-400 | tee "$out/result.txt"
grep -a -q HOPTEST "$log" || { echo "--- nothing from the test; the log starts"; head -40 "$log" | cut -c1-300; }
grep -a -q 'HOPTEST DONE' "$log" && ! grep -a -q 'HOPTEST FAILED' "$log"
