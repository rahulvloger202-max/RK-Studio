#!/usr/bin/env bash
set -e

FILE="$1"
OWNER="rahulvloger202-max"
REPO="RK-Studio"
TAG="rk-uploads"

if [ -z "$FILE" ] || [ ! -f "$FILE" ]; then
  echo "Usage: bash /sdcard/RK-Studio/rk-upload.sh /path/to/file.apk"
  exit 1
fi

if ! command -v curl >/dev/null 2>&1; then
  echo "Error: curl nahi mila."
  exit 1
fi

TOKEN=$(grep 'github.com' "$HOME/.git-credentials" 2>/dev/null | head -n 1 | sed -E 's|https://[^:]+:([^@]+)@github\.com.*|\1|')
if [ -z "$TOKEN" ]; then
  echo "Error: ~/.git-credentials mein GitHub token nahi mila."
  exit 1
fi

RAW_NAME=$(basename "$FILE")
SAFE_NAME="$(date +%s)_${RAW_NAME//[^a-zA-Z0-9._-]/_}"
SIZE_MB=$(awk "BEGIN {printf \"%.2f MB\", $(wc -c < "$FILE")/1048576}")
SHA256=$(sha256sum "$FILE" | awk '{print $1}')

echo "[1/3] Release bucket check ho raha hai..."
REL_JSON=$(curl -sS -H "Authorization: Bearer $TOKEN" -H "Accept: application/vnd.github+json" "https://api.github.com/repos/$OWNER/$REPO/releases/tags/$TAG")
REL_ID=$(printf "%s" "$REL_JSON" | sed -n 's/.*"id": \([0-9]*\).*/\1/p' | head -n 1)

if [ -z "$REL_ID" ]; then
  echo "[1/3] Naya release bucket ($TAG) bana rahe hain..."
  REL_JSON=$(curl -sS -X POST -H "Authorization: Bearer $TOKEN" -H "Accept: application/vnd.github+json" \
    -d "{\"tag_name\":\"$TAG\",\"name\":\"RK Studio Direct Uploads\",\"body\":\"Direct APK and tool uploads from RK Studio Dev\"}" \
    "https://api.github.com/repos/$OWNER/$REPO/releases")
  REL_ID=$(printf "%s" "$REL_JSON" | sed -n 's/.*"id": \([0-9]*\).*/\1/p' | head -n 1)
fi

if [ -z "$REL_ID" ]; then
  echo "Error: Release bucket create nahi ho saka. Token scope 'repo' check karo."
  exit 1
fi

echo "[2/3] Uploading $RAW_NAME ($SIZE_MB)..."
UP_JSON=$(curl --progress-bar -X POST \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/octet-stream" \
  --data-binary @"$FILE" \
  "https://uploads.github.com/repos/$OWNER/$REPO/releases/$REL_ID/assets?name=$SAFE_NAME")

DL_URL=$(printf "%s" "$UP_JSON" | sed -n 's/.*"browser_download_url": "\([^"]*\)".*/\1/p' | head -n 1)

if [ -z "$DL_URL" ]; then
  echo "Upload failed:"
  echo "$UP_JSON"
  exit 1
fi

echo ""
echo "========================================="
echo "[3/3] UPLOAD COMPLETE!"
echo "File Size : $SIZE_MB"
echo "SHA-256   : $SHA256"
echo "Direct URL: $DL_URL"
echo "========================================="
