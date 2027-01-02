#!/usr/bin/env bash
# Build the Android APK of 火车沙盘 (train-sandbox).
#
# The page is the same as the desktop one: vite builds dist/, it is copied into the
# APK's assets, and the WebView shell in android/src is compiled with aapt2, javac
# and d8. No Gradle, and no AndroidX, so the APK stays small and the build is quick.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
AND="$ROOT/android"
SDK="${ANDROID_SDK:-${ANDROID_HOME:-}}"
if [ -z "$SDK" ]; then
  echo "请设置 ANDROID_SDK（或 ANDROID_HOME）到 Android SDK 目录（需要 platform android-35 与 build-tools 35.0.0）" >&2
  exit 1
fi
BT="${ANDROID_BUILD_TOOLS:-$SDK/build-tools/35.0.0}"
JAR="${ANDROID_JAR:-$SDK/platforms/android-35/android.jar}"
AAPT2="${AAPT2:-$BT/aapt2}"
APKSIGNER="${APKSIGNER:-$BT/apksigner}"
ZIPALIGN="${ZIPALIGN:-/usr/bin/zipalign}"
D8_JAR="${D8_JAR:-$BT/lib/d8.jar}"
if [ -z "${KEYSTORE:-}" ] || [ ! -f "$KEYSTORE" ]; then
  echo "请设置 KEYSTORE 到你的发布签名密钥（仓库不包含私钥）" >&2
  exit 1
fi
if [ -z "${KEY_PASS:-}" ]; then
  echo "请设置 KEY_PASS 为 KEYSTORE 的密码" >&2
  exit 1
fi
ALIAS="${KEY_ALIAS:-dsh}"
PASS="$KEY_PASS"
# 版本号：{上游版本号}.v{迭代次数，三位}
UPSTREAM_VERSION="$(node -p "require('./package.json').version")"
ITERATION="$(tr -d '[:space:]' < "$AND/iteration.txt")"
case "$ITERATION" in
  ''|*[!0-9]*) echo "android/iteration.txt 里只能写一个非负整数" >&2; exit 1 ;;
esac
ITERATION_TEXT="$(printf '%03d' "$ITERATION")"
VERSION_NAME="${UPSTREAM_VERSION}.v${ITERATION_TEXT}"
IFS=. read -r VER_MAJOR VER_MINOR VER_PATCH <<< "$UPSTREAM_VERSION"
case "${VER_MAJOR}${VER_MINOR}${VER_PATCH}" in
  ''|*[!0-9]*) echo "无法从上游版本 $UPSTREAM_VERSION 算出 versionCode" >&2; exit 1 ;;
esac
# The name says which change this is; the version code only ever goes up, which Android needs to install over an older package.
# A number derived from the upstream version can be lower than one already installed (after renumbering the name), so keep a floor.
# 1.1.0.v005 -> ((1*100+1)*100+0)*1000+5 = 10100005
CANDIDATE_CODE=$(( ((10#$VER_MAJOR * 100 + 10#$VER_MINOR) * 100 + 10#$VER_PATCH) * 1000 + 10#$ITERATION ))
VERSION_CODE_FILE="$AND/version-code.txt"
if [ ! -f "$VERSION_CODE_FILE" ]; then
  echo "缺少 $VERSION_CODE_FILE（上一次打包用的 versionCode）" >&2
  exit 1
fi
LAST_CODE="$(tr -d '[:space:]' < "$VERSION_CODE_FILE")"
case "$LAST_CODE" in
  ''|*[!0-9]*) echo "$VERSION_CODE_FILE 里只能写一个非负整数" >&2; exit 1 ;;
esac
if [ -n "${VERSION_CODE_OVERRIDE:-}" ]; then
  VERSION_CODE="$VERSION_CODE_OVERRIDE"
elif [ "$CANDIDATE_CODE" -gt "$LAST_CODE" ]; then
  VERSION_CODE="$CANDIDATE_CODE"
else
  VERSION_CODE=$((LAST_CODE + 1))
fi
OUTDIR="$ROOT/dist-android"
VARIANT="${VARIANT:-full}"
case "$VARIANT" in
  full|simple) ;;
  *) echo "VARIANT 只能是 full 或 simple" >&2; exit 1 ;;
esac
WEB_DIR="dist"
SUFFIX=""
if [ "$VARIANT" = "simple" ]; then
  WEB_DIR="dist-simple"
  SUFFIX="-简易版"
fi
OUT="$OUTDIR/火车沙盘${SUFFIX}-${VERSION_NAME}.apk"

cd "$ROOT"

echo "==> 1/8 build the page"
if [ "${SKIP_WEB:-0}" != "1" ] || [ ! -f "$WEB_DIR/index.html" ]; then
  if [ "$VARIANT" = "simple" ]; then
    VITE_SIMPLE=1 npx vite build --outDir "$WEB_DIR"
  else
    npx vite build
  fi
fi

echo "==> 2/8 copy the page and its licences into the APK"
rm -rf "$AND/assets/www"
mkdir -p "$AND/assets/www"
cp -a "$WEB_DIR/." "$AND/assets/www/"
cp LICENSE "$AND/assets/www/LICENSE.txt"
cp desktop/licenses/Yozai-OFL.txt "$AND/assets/www/Yozai-OFL.txt"

echo "==> 3/8 compile resources"
rm -rf "$AND/build"
mkdir -p "$AND/build/gen" "$AND/build/classes" "$AND/build/dex" "$OUTDIR"
"$AAPT2" compile --dir "$AND/res" -o "$AND/build/res.zip"

echo "==> 4/8 link resources and assets"
"$AAPT2" link -o "$AND/build/base.apk" \
  -I "$JAR" \
  --manifest "$AND/AndroidManifest.xml" \
  -A "$AND/assets" \
  --java "$AND/build/gen" \
  --min-sdk-version 26 --target-sdk-version 34 \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" --replace-version \
  "$AND/build/res.zip"

echo "==> 5/8 compile Java"
find "$AND/src" "$AND/build/gen" -name '*.java' -print > "$AND/build/sources.txt"
javac -encoding UTF-8 --release 11 -cp "$JAR" -d "$AND/build/classes" @"$AND/build/sources.txt"

echo "==> 6/8 turn the classes into DEX"
find "$AND/build/classes" -name '*.class' -print > "$AND/build/classes.txt"
java -Xmx2g -cp "$D8_JAR" com.android.tools.r8.D8 \
  --min-api 26 --lib "$JAR" \
  --output "$AND/build/dex" @"$AND/build/classes.txt"

echo "==> 7/8 package and align (versionCode $VERSION_CODE)"
python3 "$AND/tools/package_apk.py" "$AND/build/base.apk" "$AND/build/dex/classes.dex" "$AND/build/unsigned.apk"
"$ZIPALIGN" -f 4 "$AND/build/unsigned.apk" "$AND/build/aligned.apk"

echo "==> 8/8 sign"
if [ ! -f "$KEYSTORE" ]; then
  echo "缺少统一签名密钥：$KEYSTORE" >&2
  exit 1
fi
"$APKSIGNER" sign --ks "$KEYSTORE" --ks-key-alias "$ALIAS" \
  --ks-pass "pass:$PASS" --key-pass "pass:$PASS" \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --out "$OUT" "$AND/build/aligned.apk"

"$APKSIGNER" verify --print-certs "$OUT" > "$AND/build/verify.txt"
head -4 "$AND/build/verify.txt"
"$AAPT2" dump badging "$OUT" > "$AND/build/badging.txt"
head -6 "$AND/build/badging.txt"
ls -lh "$OUT"

printf '%s\n' "$VERSION_CODE" > "$VERSION_CODE_FILE"
if [ -n "${COPY_TO:-}" ] && [ -d "$COPY_TO" ]; then
  cp -f "$OUT" "$COPY_TO/火车沙盘${SUFFIX}-${VERSION_NAME}.apk"
  echo "copied to $COPY_TO/火车沙盘${SUFFIX}-${VERSION_NAME}.apk"
fi
