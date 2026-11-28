#!/usr/bin/env bash
set -euo pipefail
mkdir -p qa-evidence
stage=transport
record_device_evidence() {
  local status=$?
  timeout 25s adb logcat -d -s SurfaceWindLive:I '*:S' \
    | tee qa-evidence/device-live-forecast.txt || true
  timeout 25s adb logcat -d -t 2500 > qa-evidence/android-logcat.txt 2>&1 || true
  local display
  display="$(grep -F 'Public test point 36,135.5:' qa-evidence/device-live-forecast.txt | tail -1 || true)"
  if [[ -n "$display" ]]; then
    display="${display#*Public test point 36,135.5: }"
    echo "::notice title=Android-16 public-point display::${display//%/%25}"
  fi
  if ((status != 0)); then
    echo "::error title=Android 16 test interrupted::Stage ${stage} exited with code ${status}"
  fi
}
trap record_device_evidence EXIT
timeout 25s adb devices -l | tee qa-evidence/adb-devices.txt
test "$(timeout 25s adb get-state)" = device

stage=system-check
sdk="$(timeout 25s adb shell getprop ro.build.version.sdk | tr -d '\r')"
printf 'Android SDK level: %s\n' "$sdk" | tee qa-evidence/runtime-sdk.txt
test "$sdk" = 36
timeout 25s adb shell dumpsys webviewupdate > qa-evidence/webview.txt || true
# Use the emulator's normal Internet connection and only public coordinates.
timeout 25s adb shell settings get global airplane_mode_on | tee qa-evidence/network-mode.txt || true

stage=instrumentation
timeout 9m gradle -p android-v4 --no-daemon :app:connectedDebugAndroidTest \
  2>&1 | tee qa-evidence/android-tests.log
