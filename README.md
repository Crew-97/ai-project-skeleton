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

## 시작하기

- 공통 작업 규칙: [AGENTS.md](AGENTS.md). Claude Code는 `CLAUDE.md`가 이 파일을 가져온다.
- 진행상황·결정기록: 기록 브랜치 `codex/collaboration`. 브랜치를 바꾸지 않고 `git show origin/codex/collaboration:진행상황.md`로 읽는다.
- 기획: [기획 자료 안내](docs/기획/README.md)
- 디자인: [디자인 자료실](docs/design/README.md)
- 하네스(스킬·규칙 운영): [하네스 운영](docs/하네스/하네스운영.md) · [스킬 목록](docs/하네스/스킬목록.md)
