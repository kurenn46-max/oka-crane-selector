#!/usr/bin/env bash
set -euo pipefail
umask 077
fail(){ printf '%s\n' "$*" >&2; exit 1; }
[[ $# == 5 ]] || fail 'Usage: sign.sh unsigned.apk expected_sha256 keystore alias output.apk'
in=$1; expected=$2; key=$3; alias=$4; out=$5
[[ -f "$in" && -f "$key" ]] || fail 'Input APK or keystore missing'
[[ "$expected" =~ ^[0-9a-fA-F]{64}$ ]] || fail 'Invalid expected SHA256'
[[ ! -e "$out" && ! -L "$out" && ! -e "$out.sha256" && ! -L "$out.sha256" ]] || fail 'Output already exists'
for tool in sha256sum apksigner aapt zipalign mktemp; do command -v "$tool" >/dev/null || fail "Missing tool: $tool"; done
actual=$(sha256sum -- "$in"); actual=${actual%% *}
[[ "$actual" == "${expected,,}" ]] || fail 'APK checksum mismatch'
[[ $(aapt dump badging "$in" | head -n 1) == "package: name='jp.oka.surfacewind' "* ]] || fail 'Unexpected package'
if apksigner verify "$in" >/dev/null 2>&1; then fail 'Input already signed'; fi
work=$(mktemp -d); trap 'rm -rf -- "$work"' EXIT
zipalign -p -f 4 "$in" "$work/aligned.apk"
apksigner sign --ks "$key" --ks-key-alias "$alias" --out "$work/signed.apk" "$work/aligned.apk"
apksigner verify --verbose --print-certs "$work/signed.apk"
zipalign -c -p 4 "$work/signed.apk"
[[ $(aapt dump badging "$work/signed.apk" | head -n 1) == "package: name='jp.oka.surfacewind' "* ]] || fail 'Unexpected signed package'
(set -o noclobber; cat "$work/signed.apk" > "$out")
(set -o noclobber; sha256sum -- "$out" > "$out.sha256")
printf 'Signed APK: %s\n' "$out"
