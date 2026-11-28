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
    local result
    result="$(grep -m1 -E 'AssertionError:|INSTRUMENTATION_FAILED:|INSTRUMENTATION_RESULT: shortMsg='       qa-evidence/android-tests.log 2>/dev/null || true)"
    if [[ -n "$result" ]]; then
      result="${result//$'\r'/}"
      echo "::error title=Android test failure::${result//%/%25}"
    fi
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

# Both APKs were already assembled and checked on the host. Running them directly
# avoids a second Gradle invocation competing with the Android emulator.
stage=install-app
timeout 120s adb install --no-streaming -r android-v4/app/build/outputs/apk/debug/app-debug.apk
stage=install-tests
timeout 120s adb install --no-streaming -r -t \
  android-v4/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk

if [[ "${SURFACE_WIND_SOFTWARE_EMULATOR:-false}" = true ]]; then
  # sys.boot_completed can precede the boot broadcasts and launcher startup.
  # Starting instrumentation during that work previously caused a startup ANR.
  stage=settle-software-emulator
  timeout 60s adb shell am wait-for-broadcast-idle 2>&1 \
    | tee qa-evidence/boot-broadcasts.txt || true
  {
    for ((sample=0; sample<12; sample++)); do
      pressure="$(timeout 10s adb shell cat /proc/pressure/cpu 2>/dev/null)" || break
      printf '%s %s\n' "$(date -u +%FT%TZ)" "$pressure"
      if awk -F '[ =]' '$1 == "some" && $3 < 40 { idle=1 } END { exit !idle }' <<< "$pressure"; then
        break
      fi
      sleep 5
    done
  } | tee qa-evidence/boot-cpu-pressure.txt
fi

stage=instrumentation
timeout 7m adb shell am instrument -w -r \
  jp.oka.surfacewind.forecastqa.test/androidx.test.runner.AndroidJUnitRunner \
  2>&1 | tee qa-evidence/android-tests.log
grep -Eq '^OK \(3 tests\)[[:space:]]*$' qa-evidence/android-tests.log
echo "::notice title=Android 16 instrumentation::All 3 device tests passed."
