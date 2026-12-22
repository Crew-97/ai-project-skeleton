#!/usr/bin/env bash
# 문서의 줄 끝 공백을 찾는다.
grep -rn ' $' docs && exit 1 || exit 0
