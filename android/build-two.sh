#!/usr/bin/env bash
# Build one full and one simple APK with the same iteration and versionCode.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
./android/build.sh
CODE="$(tr -d '[:space:]' < android/version-code.txt)"
VARIANT=simple VERSION_CODE_OVERRIDE="$CODE" ./android/build.sh
