#!/usr/bin/env bash
set -euo pipefail

mkdir -p artifacts

# The hosted runner can start the emulator before the ADB daemon is ready.
adb_device=""
for attempt in $(seq 1 45); do
  adb start-server >/dev/null 2>&1 || true
  adb_device="$(adb devices 2>/dev/null | awk '$1 ~ /^emulator-[0-9]+$/ && $2 == "device" { print $1; exit }')"
  if [[ -n "$adb_device" ]]; then
    break
  fi
  sleep 2
done

if [[ -z "$adb_device" ]]; then
  adb devices -l > artifacts/adb-devices.txt 2>&1 || true
  exit 1
fi

adb -s "$adb_device" wait-for-device
booted=""
for attempt in $(seq 1 120); do
  booted="$(adb -s "$adb_device" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true)"
  if [[ "$booted" == "1" ]]; then
    break
  fi
  sleep 2
done

if [[ "$booted" != "1" ]]; then
  adb -s "$adb_device" logcat -d > artifacts/android-logcat.txt 2>&1 || true
  adb devices -l > artifacts/adb-devices.txt 2>&1 || true
  exit 1
fi

adb -s "$adb_device" install -r mobile/android/app/build/outputs/apk/release/app-release.apk
adb -s "$adb_device" shell settings put global window_animation_scale 0
adb -s "$adb_device" shell settings put global transition_animation_scale 0
adb -s "$adb_device" shell settings put global animator_duration_scale 0

set +e
maestro test --format junit --output artifacts/maestro-results.xml --test-output-dir artifacts/maestro-output .maestro/smoke-test.yaml
test_status=$?
set -e

adb -s "$adb_device" logcat -d > artifacts/android-logcat.txt 2>&1 || true
adb devices -l > artifacts/adb-devices.txt 2>&1 || true
exit "$test_status"
