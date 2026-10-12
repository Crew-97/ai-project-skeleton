# 변경 이력

이 템플릿 저장소의 버전 이력이다. 형식은 Keep a Changelog를 따르고 버전은 Git 태그 `vX.Y.Z`와 같다. 템플릿에서 만든 프로젝트는 README의 "스켈레톤 기준"에 생성 당시 버전을 적고, 갱신을 받을 때 이 문서의 해당 구간을 읽는다.

## [Unreleased]

## [0.1.1] - 2026-10-12

### 수정
- `skills-sync.mjs add`가 스킬 이름을 셸 명령에 넣기 전에 이름 규칙(소문자·숫자·하이픈)을 검사한다.
- `init-project.mjs`가 `--push`를 `--commit` 없이 받으면 아무것도 바꾸기 전에 거부한다. 쓰지 않는 함수를 제거했다.

## [0.1.0] - 2026-10-12

### 추가
- 공통 작업 규칙 `AGENTS.md`(플레이스홀더·하네스 운영 절 포함)와 `CLAUDE.md`, 디자인 자료실 `docs/design/`, 기획 프롬프트 `docs/기획/`을 ps1 저장소에서 추출.
- 프로젝트 스킬 7개를 `.claude/skills/`와 `.agents/skills/`에 복사본으로 수록: brainstorming, writing-plans, test-driven-development(obra/superpowers), grill-me, grilling(mattpocock/skills), web-design-guidelines(vercel-labs/agent-skills), personal-ui-design(자체).
- `tools/skills-sync.mjs`(add·update·check·pin·list·verify), `tools/init-project.mjs`, `tools/skills.manifest.json`.
- `docs/하네스/` 운영 문서: 템플릿사용법, 하네스운영, 스킬목록, 서드파티_라이선스.
- `template/records/` 기록 브랜치 시작 파일과 `.github/pull_request_template.md`.
