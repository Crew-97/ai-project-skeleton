<!-- template:start -->
> **템플릿 안내.** 이 저장소는 `ai-project-skeleton` 템플릿에서 생성됐다. 아래 명령으로 초기화하면 이 안내와 `{{…}}` 자리표시자가 실제 값으로 바뀌고 기록 브랜치가 만들어진다. 절차는 [템플릿 사용법](docs/하네스/템플릿사용법.md)을 본다.
>
> ```
> node tools/init-project.mjs
> ```
<!-- template:end -->
# {{PROJECT_NAME}}

{{PROJECT_PURPOSE}}

## 프로젝트 현재값

| 항목 | 현재값 |
|---|---|
| 목적 | {{PROJECT_PURPOSE}} |
| 대상 사용자 | 미정 |
| 핵심 기능 | 미정 |
| 기술 스택 | 미정 |
| 실행·테스트 명령 | 미정. 스택을 정하면 여기에 적는다. AI는 여기 적힌 명령만 사용한다 |
| 구현 | 미착수 |
| 배포 | 없음 |
| 스켈레톤 기준 | v{{SKELETON_VERSION}} ({{DATE}} 생성) |

## 필요한 작업에만 꺼내 쓰는 스킬

[선택형 스킬 자료실](skill-library/README.md)에 설계 질문, 디버깅, 문서·표·발표 자료 제작, 세션 인계 등에 쓸 원본 스킬 48개와 Spec Kit 양식 5개를 모았다. 프로젝트를 만들면 자료만 함께 복사된다. 사용할 때는 원하는 파일을 요청에서 직접 지정한다.

예를 들어 “지금까지 배제한 가설과 남은 실험을 [handoff](skill-library/sources/matt/skills/productivity/handoff/SKILL.md) 방식으로 정리해 줘”라고 요청한다. 협업 제안서를 쓸 때는 [문서 공동 작성](skill-library/sources/anthropic/skills/doc-coauthoring/SKILL.md), 기존 설계를 그릴 때는 [아키텍처 도식](skill-library/sources/diagram/skills/stack-diagram/SKILL.md)을 골라도 된다. 기본 등록 스킬은 [활성 스킬 목록](docs/하네스/스킬목록.md)에서 따로 관리한다.

## Claude 세션과 병렬 작업

`node tools/workflow-kits.mjs fetch`로 참고 도구 다섯 개를 고정된 커밋에서 준비한다. Windows에서 `/session`으로 지정 폴더에 Claude를 더 열 수 있다. 기본 환경·상주 세션·위키 원장·Orca의 사용법은 [세션 도구](docs/하네스/세션도구.md)에, 작업 배정과 동시성 모델 예제는 [병렬 작업과 검증](docs/하네스/병렬작업과검증.md)에 있다.

## 시작하기

- 공통 작업 규칙: [AGENTS.md](AGENTS.md). Claude Code는 `CLAUDE.md`가 이 파일을 가져온다.
- 진행상황·결정기록: 기록 브랜치 `codex/collaboration`. 브랜치를 바꾸지 않고 `git show origin/codex/collaboration:진행상황.md`로 읽는다.
- 기획: [기획 자료 안내](docs/기획/README.md)
- 디자인: [디자인 자료실](docs/design/README.md)
- 하네스(스킬·규칙 운영): [하네스 운영](docs/하네스/하네스운영.md) · [스킬 목록](docs/하네스/스킬목록.md)
