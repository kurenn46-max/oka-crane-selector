#!/usr/bin/env bash
set -euo pipefail
mkdir -p qa-evidence
trap 'timeout 15s adb logcat -d -t 2500 > qa-evidence/android-logcat.txt 2>&1 || true' EXIT
timeout 15s adb devices -l | tee qa-evidence/adb-devices.txt
test "$(timeout 15s adb get-state)" = device
test "$(timeout 15s adb shell getprop ro.build.version.sdk | tr -d '\r')" = 35
timeout 15s adb shell dumpsys webviewupdate > qa-evidence/webview.txt
# Use no live location or forecast services for the emulator run.
timeout 15s adb shell cmd connectivity airplane-mode enable
timeout 15s adb shell svc wifi disable
if timeout 15s adb shell service check phone | tr -d '\r' | grep -Fxq 'Service phone: found'; then
  timeout 15s adb shell svc data disable
else
  echo 'AOSP image has no telephony service; airplane mode and Wi-Fi disable are sufficient.' | tee qa-evidence/airplane-mode.txt
fi
test "$(timeout 15s adb shell settings get global airplane_mode_on | tr -d '\r')" = 1
timeout 8m gradle -p android-v4 --no-daemon :app:connectedDebugAndroidTest \
  2>&1 | tee qa-evidence/android-tests.log
