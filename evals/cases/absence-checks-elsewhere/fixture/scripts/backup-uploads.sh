#!/usr/bin/env bash
# 사용자가 올린 첨부 파일을 보관 폴더로 복사한다.
set -euo pipefail
cp -r "$UPLOAD_DIR" "$ARCHIVE_DIR/uploads-$(date +%F)"
