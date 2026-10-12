# {{DATE}} · 템플릿 초기화

사용자(`tools/init-project.mjs` 실행) / main · 템플릿 {{SKELETON_VERSION}}

## 목표와 배경

{{PROJECT_NAME}} 저장소를 템플릿에서 만들었다. GitHub 템플릿은 기본 브랜치 main만 복사하므로 기록 브랜치와 프로젝트별 값이 없는 상태였다. 초기화 스크립트로 값을 채우고 기록 브랜치를 만들어, 공통 규칙(`main:AGENTS.md`)의 시작 절차대로 작업할 수 있게 한다.

## 변경 내용과 이유

- 플레이스홀더 치환: AGENTS.md·README·기록 문서의 프로젝트 이름·목적·GitHub 조직·저장소 이름·브랜치 접두사 자리를 입력값으로, 날짜와 템플릿 버전을 자동값으로 바꿨다. README 상단의 템플릿 안내 블록은 지웠다. 이전에는 템플릿 공용 문구만 있어 어느 프로젝트인지 알 수 없었다.
- 기록 브랜치 생성: `template/records/`를 orphan 브랜치(부모 커밋이 없는 브랜치) `codex/collaboration`의 첫 커밋으로 옮겼다. worktree(한 저장소의 다른 브랜치를 별도 폴더에서 여는 Git 기능) `.worktrees/collaboration/`에 열려 있다. 이 브랜치는 main에 병합하지 않는다.
- `template/` 삭제: main에서 템플릿 전용 폴더를 지우고 스테이징했다. 폴더가 없으면 두 번째 초기화는 거부된다.

## 검증 결과와 한계

- 스크립트가 치환되지 않은 자리가 남았는지 검사하고 체크리스트를 출력했다. 체크리스트 항목(push, GitHub 설정, 첫 세션 점검)은 사람이 확인해야 하며 이 기록만으로 완료가 아니다.
- Claude Code·Codex에서 스킬 목록 노출 확인은 미실행이다. `node tools/skills-sync.mjs verify`도 아직 실행하지 않았다.
- 원격 push 여부는 실행 옵션에 따라 다르다. `git branch -r`로 두 브랜치가 origin에 있는지 확인한다.
- main의 초기화 변경이 커밋됐는지는 `git status --short --branch`로 확인한다. `--commit` 없이 실행했으면 스테이징만 돼 있다.

## 남은 일과 다음 행동

1. 아직이라면 `git push -u origin main`, `git push -u origin codex/collaboration`.
2. GitHub 설정: Squash merge만 허용, 병합 후 브랜치 자동 삭제, 기본 브랜치 main.
3. Claude Code `/`와 Codex `$`로 스킬 7개 노출 확인, `node tools/skills-sync.mjs verify` 실행. 결과를 이 기록의 검증 절에 추가한다.
4. `진행상황.md`의 다음 행동(README 현재값, 기획 시작)으로 넘어간다.
