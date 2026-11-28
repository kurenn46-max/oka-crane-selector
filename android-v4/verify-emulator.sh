#!/usr/bin/env bash
set -euo pipefail
mkdir -p qa-evidence
trap 'timeout 15s adb logcat -d -t 2500 > qa-evidence/android-logcat.txt 2>&1 || true' EXIT
timeout 15s adb devices -l | tee qa-evidence/adb-devices.txt
test "$(timeout 15s adb get-state)" = device
test "$(timeout 15s adb shell getprop ro.build.version.sdk | tr -d '\r')" = 36
timeout 15s adb shell dumpsys webviewupdate > qa-evidence/webview.txt
# Use the emulator's normal Internet connection and only public coordinates.
timeout 15s adb shell settings get global airplane_mode_on | tee qa-evidence/network-mode.txt
timeout 8m gradle -p android-v4 --no-daemon :app:connectedDebugAndroidTest \
  2>&1 | tee qa-evidence/android-tests.log
timeout 15s adb logcat -d -s SurfaceWindLive:I '*:S' | tee qa-evidence/device-live-forecast.txt
grep -F 'Public test point 36,135.5:' qa-evidence/device-live-forecast.txt
