#!/usr/bin/env bash
# 개발용 예시 데이터를 넣는다.
psql "$DATABASE_URL" -f scripts/seed.sql
