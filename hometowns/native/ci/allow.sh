#!/bin/bash
# Lets the test app see the simulated iPhone's photos. simctl's own way is not enough on newer systems, so the answer is also written down directly
xcrun simctl privacy booted grant photos com.hoptowns.app; xcrun simctl privacy booted grant photos-add com.hoptowns.app
db="$HOME/Library/Developer/CoreSimulator/Devices/$1/data/Library/TCC/TCC.db"
sqlite3 "$db" "select service, client, auth_value, auth_reason, auth_version from access where client like '%hoptowns%'"
sqlite3 "$db" "update access set auth_value = 2, auth_version = 2 where client = 'com.hoptowns.app' and service like 'kTCCServicePhotos%'"
sqlite3 "$db" "select service, auth_value, auth_version from access where client = 'com.hoptowns.app'"
xcrun simctl spawn booted launchctl kill 9 system/com.apple.tccd || true
(brew install facebook/fb/idb-companion && pip3 install --break-system-packages fb-idb) > idb.txt 2>&1; tail -3 idb.txt; which idb idb_companion; idb connect "$1" | tail -1
true
