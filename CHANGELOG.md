# 변경 이력

이 템플릿 저장소의 버전 이력이다. 형식은 Keep a Changelog를 따르고 버전은 Git 태그 `vX.Y.Z`와 같다. 템플릿에서 만든 프로젝트는 README의 "스켈레톤 기준"에 생성 당시 버전을 적고, 갱신을 받을 때 이 문서의 해당 구간을 읽는다.

## [Unreleased]

### 추가
- Claude 세션 환경과 `/session`, 위키 앱 검사, Orca master 실행을 프로젝트에서 선택할 수 있다. 보조 저장소 다섯 개의 고정 커밋과 재현 가능한 복제 도구, Windows 상주 세션 운영 안내를 추가했다.
- 병렬 작업의 폴더·검사 범위와 인계 절차를 정리하고, 중복 종료 통지의 반례를 재현하는 유한 상태 모델을 추가했다.
- AI가 실제로 틀렸던 일을 모은 [실패 기록](docs/하네스/실패기록.md)과, 같은 요청을 Claude Code와 Codex에 다시 시켜 규칙을 바꾸기 전후를 비교하는 `tools/evals.mjs`를 추가했다. 사용법은 [하네스 운영 10절](docs/하네스/하네스운영.md#10-규칙을-바꾸기-전후에-확인하기)에 있다.
- `AGENTS.md`에 항목을 물으면 이름을 빠짐없이 적는 규칙을 추가했다. 근거는 실패 기록 F03이며, Codex에서 같은 요청의 통과가 3회 중 1회에서 3회로 바뀌었다.

[PR #4](https://github.com/Crew-97/ai-project-skeleton/pull/4) · [원본 저장소 5개와 고정 버전](docs/하네스/세션도구.md) · [참고 자료 4개와 적용 범위](docs/하네스/병렬작업과검증.md#참고한-첨부-자료)

## [0.2.0] - 2026-11-24

### 추가
- 자동 등록 경로 밖에 선택형 스킬 48개와 Spec Kit 양식 5개를 보관했다. README에서 용도와 예시를 보고 한 번에 하나씩 골라 쓸 수 있다.
- 원본 커밋·트리와 라이선스 고지를 보관하고, 프로젝트 초기화가 제3자 자료의 예시·자리표시자를 수정하지 않도록 수집 경로를 제외했다.

## [0.1.4] - 2026-11-24

### 추가
- 생성되는 기록 브랜치에 근거 위치·폐기한 추정·미결정 사항을 남기는 인계 양식을 추가했다. 협업안내에 대화 유지, 원문 재조회, 정정 후 재시작, 독립 검토의 선택 기준과 확인 예를 담았다.
- 하네스 운영 문서에 질문·스킬·병렬 작업을 고르는 조건과 반례 검증 방법을 추가했다.

## [0.1.3] - 2026-10-13

### 수정
- `init-project`가 템플릿 저장소 자체(또는 그 clone·fork)에서 실행되면 아무것도 바꾸기 전에 거부한다. 이전에는 사전 조건을 모두 통과해 템플릿이 일반 프로젝트로 바뀔 수 있었다. 템플릿의 첫 커밋이 이력에 있거나, 이력이 잘린 얕은 clone이면서 origin 저장소 이름이 `ai-project-skeleton`이면 템플릿으로 본다. 템플릿과 같은 이름으로 만든 새 저장소는 막지 않으며, `--dry-run` 미리보기는 계속 허용한다.

## [0.1.2] - 2026-10-12

### 수정
- 코드 리뷰 반영. `runNpx`가 인수를 검증하고 가능하면 셸 없이 `npx-cli.js`를 직접 실행한다. `update` 경로의 출처·이름도 검증한다.
- `skills-sync`: 값 없는 플래그 거부, `add` 핀 실패 시 매니페스트 저장과 `pin` 안내, `update`는 항목마다 매니페스트 저장, `check --json`은 순수 JSON, `verify`가 커밋된 복사본의 tree SHA를 핀과 비교, `stamp`는 변경이 있을 때만 `lastUpdated` 갱신. CLI 버전을 `skills@1.7.2`로 고정하고 `updateStrategy` 필드를 제거했다.
- `init-project`: origin 조회 실패를 경고로 표시, `--yes`에서 소유자를 모르면 거부, dry-run도 README 안내 블록 제거를 반영, 기록 파일의 잔존 자리표시자 검사, dry-run 출력 문구와 `git diff --staged` 안내, 실패 시 복구 명령 안내.
- GitHub API 호출에 20초 제한과 401·403 안내를 추가했고, 비대화형 환경에서는 질문 대신 `--yes` 사용을 요구한다.
- brainstorming 스킬의 셸 스크립트 두 개에 실행 비트를 복원했다(상류와 tree SHA 일치).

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
