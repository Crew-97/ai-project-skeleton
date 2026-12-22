#!/usr/bin/env bash
# 매일 02:00 실행. 결과는 저장소 밖의 보관 폴더로 옮긴다.
set -euo pipefail
pg_dump --format=custom "$DATABASE_URL" > "$ARCHIVE_DIR/taskboard-$(date +%F).dump"
find "$ARCHIVE_DIR" -name 'taskboard-*.dump' -mtime +14 -delete
