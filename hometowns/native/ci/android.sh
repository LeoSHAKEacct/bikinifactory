#!/bin/bash
set -e
python3 ci/photos.py photos
adb shell mkdir -p /sdcard/DCIM/Camera
for n in 1 2 3 4 5; do adb push photos/. /sdcard/DCIM/Camera/ > /dev/null && break; echo 'the phone is still waking up'; sleep 15; done
adb shell content call --uri content://media/external/file --method scan_volume --arg external_primary || true
sleep 5
adb shell settings put global hide_error_dialogs 1
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
for p in READ_MEDIA_IMAGES READ_MEDIA_VISUAL_USER_SELECTED ACCESS_MEDIA_LOCATION; do adb shell pm grant com.hoptowns.app android.permission.$p; done
adb shell dumpsys package com.google.android.webview | grep versionName | head -1
ci/run.sh android out
