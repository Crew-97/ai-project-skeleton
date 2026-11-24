# 선택형 스킬 자료실

작업 하나에 필요한 지침과 예시를 찾아보는 곳이다. 아래 스킬 이름을 누르면 보관한 원문이 열린다. 레시피, 보조 스크립트, 양식은 같은 폴더에 함께 있다. 각 모음집 제목 아래의 상류 링크에서는 수집 시점의 전체 목록을 볼 수 있다.

## 어떤 작업에 쓸까?

| 상황 | 처음 열어볼 자료 | 요청 예시 |
|---|---|---|
| 요구가 아직 모호하다 | [설계 질문](sources/matt/skills/engineering/grill-with-docs/SKILL.md) | “구현이 달라질 질문을 먼저 묻고, 합의한 용어를 기록해 줘.” |
| 기존 명세와 구현이 어긋난다 | [OpenSpec 변경 검증](sources/openspec/skills/openspec-verify-change/SKILL.md) | “이 변경 제안에서 아직 구현하지 않은 요구를 찾아 줘.” |
| 긴 디버깅을 다음 세션에 넘긴다 | [인계](sources/matt/skills/productivity/handoff/SKILL.md) · [원인 추적](sources/superpowers/skills/systematic-debugging/SKILL.md) | “실패 입력, 배제한 가설, 다음에 재현할 명령만 인계해 줘.” |
| 회의 결정을 팀 문서로 만든다 | [문서 공동 작성](sources/anthropic/skills/doc-coauthoring/SKILL.md) · [Notion 지식 정리](sources/openai/skills/.curated/notion-knowledge-capture/SKILL.md) | “이 메모를 보고 결정 이유와 열린 질문이 드러나는 초안을 써 줘.” |
| 설계를 그림으로 전달한다 | [stack-diagram](sources/diagram/skills/stack-diagram/SKILL.md) | “구성 요소와 연결을 먼저 맞추고 서비스 흐름을 도식화해 줘.” |

## 한 번 쓰는 법

필요한 항목의 파일 경로를 요청에 넣는다. 예를 들어 “`skill-library/sources/ecc/skills/architecture-decision-records/SKILL.md`를 읽고, 이번 DB 선택의 대안과 이유를 한 장으로 정리해 줘.”라고 요청한다. 이렇게 사용하면 프로젝트에 설치하거나 기본 규칙을 바꿀 필요가 없다. 여러 번 써 본 뒤 상시 호출하고 싶을 때만 [정식 등록 절차](../docs/하네스/하네스운영.md#3-스킬-추가-절차)를 따른다.

## 보관한 원본

스킬 48개와 Spec Kit 양식 5개를 수록했다. 프로젝트에 기본 등록된 7개 스킬은 [활성 목록](../docs/하네스/스킬목록.md)에서 확인한다. 자료실의 버전은 고정돼 있다. 갱신할 때는 [출처 목록](sources.lock.json)의 커밋과 경로를 기준으로 변경분·의존성·라이선스를 대조한다.

### Anthropic Skills

문서 초안은 지침만 읽어 시작할 수 있다. Office·PDF 작업에 필요한 변환기와 Python·Node 의존성은 각 스킬의 준비 절을 따른다. [상류 전체 목록](https://github.com/anthropics/skills/tree/e4bb5d960d87126ff3b3a8af1a104b7db67560ba)

| 스킬 | 적용할 일 |
|---|---|
| [doc-coauthoring](sources/anthropic/skills/doc-coauthoring/SKILL.md) | 문서 공동 작성 |
| [brand-guidelines](sources/anthropic/skills/brand-guidelines/SKILL.md) | 브랜드 스타일 적용 |
| [internal-comms](sources/anthropic/skills/internal-comms/SKILL.md) | 팀 공지·상태 보고 |
| [frontend-design](sources/anthropic/skills/frontend-design/SKILL.md) | UI 방향 설계 |
| [theme-factory](sources/anthropic/skills/theme-factory/SKILL.md) | 자료 테마 선택 |
| [docx](sources/anthropic/skills/docx/SKILL.md) | Word 문서 작성·수정 |
| [xlsx](sources/anthropic/skills/xlsx/SKILL.md) | 표 데이터와 수식 점검 |
| [pptx](sources/anthropic/skills/pptx/SKILL.md) | 발표 자료 생성·편집 |
| [pdf](sources/anthropic/skills/pdf/SKILL.md) | PDF 추출·양식 작업 |

### OpenAI Skills

Notion 작업은 대상 워크스페이스 연결, PR 댓글 작업은 GitHub CLI 인증, 노트북 실행은 Python 환경이 필요하다. define-goal은 목표·완료 조건 정리에 쓴다. [상류 전체 목록](https://github.com/openai/skills/tree/49f948faa9258a0c61caceaf225e179651397431)

| 스킬 | 적용할 일 |
|---|---|
| [define-goal](sources/openai/skills/.curated/define-goal/SKILL.md) | 작업 목표·완료 조건 정리 |
| [gh-address-comments](sources/openai/skills/.curated/gh-address-comments/SKILL.md) | PR 리뷰 의견 정리 |
| [jupyter-notebook](sources/openai/skills/.curated/jupyter-notebook/SKILL.md) | 실험 노트북 구성 |
| [notion-knowledge-capture](sources/openai/skills/.curated/notion-knowledge-capture/SKILL.md) | 논의 내용을 지식 문서로 정리 |
| [notion-research-documentation](sources/openai/skills/.curated/notion-research-documentation/SKILL.md) | Notion 자료 조사·종합 |
| [notion-spec-to-implementation](sources/openai/skills/.curated/notion-spec-to-implementation/SKILL.md) | 명세를 구현 과제로 분해 |

### ECC

컨텍스트·비용·설계 판단처럼 필요한 주제 하나를 고른다. 검증 명령과 테스트는 대상 프로젝트에 맞춰 실행한다. [상류 전체 목록](https://github.com/affaan-m/ECC/tree/4adeee6732a12d1540f49a4d50a38ce8c97f9a53)

| 스킬 | 적용할 일 |
|---|---|
| [architecture-decision-records](sources/ecc/skills/architecture-decision-records/SKILL.md) | 설계 대안·선택 이유 기록 |
| [codebase-onboarding](sources/ecc/skills/codebase-onboarding/SKILL.md) | 처음 보는 코드베이스 파악 |
| [context-budget](sources/ecc/skills/context-budget/SKILL.md) | 자료와 대화의 컨텍스트 예산 |
| [cost-aware-llm-pipeline](sources/ecc/skills/cost-aware-llm-pipeline/SKILL.md) | 모델 사용 비용 관리 |
| [docs-governance](sources/ecc/skills/docs-governance/SKILL.md) | 문서 원본과 사본 관리 |
| [strategic-compact](sources/ecc/skills/strategic-compact/SKILL.md) | 단계 전환 때 압축 시점 판단 |
| [verification-loop](sources/ecc/skills/verification-loop/SKILL.md) | 변경 결과 검증 |
| [tdd-workflow](sources/ecc/skills/tdd-workflow/SKILL.md) | 테스트 주도 개발 흐름 |

### Superpowers

원인 추적이나 리뷰처럼 막힌 단계에 적용한다. 병렬 분담과 리뷰 위임은 사용하는 에이전트가 해당 기능을 지원할 때 쓴다. [상류 전체 목록](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7)

| 스킬 | 적용할 일 |
|---|---|
| [receiving-code-review](sources/superpowers/skills/receiving-code-review/SKILL.md) | 리뷰 제안 타당성 판단 |
| [requesting-code-review](sources/superpowers/skills/requesting-code-review/SKILL.md) | 코드 리뷰 의뢰 준비 |
| [systematic-debugging](sources/superpowers/skills/systematic-debugging/SKILL.md) | 증상·가설·원인 추적 |
| [verification-before-completion](sources/superpowers/skills/verification-before-completion/SKILL.md) | 완료 보고 전 실행 결과 확인 |
| [dispatching-parallel-agents](sources/superpowers/skills/dispatching-parallel-agents/SKILL.md) | 독립 작업 나누기 |

### Matt Pocock’s Skills

설계 질문, 새 세션 인계, 개념 학습 중 하나를 고른다. 일부 엔지니어링 스킬은 같은 저자의 다른 스킬이나 프로젝트 용어 문서를 참조한다. [상류 전체 목록](https://github.com/mattpocock/skills/tree/abeeaf95660ba9e8b7c753eb38f441ca707a8823)

| 스킬 | 적용할 일 |
|---|---|
| [grill-with-docs](sources/matt/skills/engineering/grill-with-docs/SKILL.md) | 명세의 전제를 묻고 합의 기록 |
| [handoff](sources/matt/skills/productivity/handoff/SKILL.md) | 다음 세션 인계문 작성 |
| [teach](sources/matt/skills/productivity/teach/SKILL.md) | 개념을 사례로 학습 |
| [writing-for-agents](sources/matt/skills/productivity/writing-for-agents/SKILL.md) | 에이전트가 읽는 문서 작성 |
| [domain-modeling](sources/matt/skills/engineering/domain-modeling/SKILL.md) | 도메인 용어 정리 |

### Compound Engineering

작업 종료 시 인계·회고·해결 기록을 비교할 수 있다. 전체 워크플로가 부르는 에이전트나 공용 도구는 Compound Engineering 플러그인 환경을 전제로 한다. [상류 전체 목록](https://github.com/EveryInc/compound-engineering-plugin/tree/fcb5e3adc1890db34f482f73e2449f3c57a2f423)

| 스킬 | 적용할 일 |
|---|---|
| [ce-compound](sources/every/skills/ce-compound/SKILL.md) | 해결한 문제를 재사용할 문서로 기록 |
| [ce-handoff](sources/every/skills/ce-handoff/SKILL.md) | 작업 상태 인계 |
| [ce-retro](sources/every/skills/ce-retro/SKILL.md) | 작업 회고 |
| [ce-doc-review](sources/every/skills/ce-doc-review/SKILL.md) | 문서 검토 |

### BMAD Method

기획·설계를 여러 산출물로 나눌 때 쓴다. 설정 치환과 보조 스크립트를 호출하는 흐름은 대상 프로젝트의 BMAD 설정과 uv 등 각 스킬이 지정한 도구가 필요하다. [상류 전체 목록](https://github.com/bmad-code-org/BMAD-METHOD/tree/e435a22574fe55722841086e5566420178b98df3)

| 스킬 | 적용할 일 |
|---|---|
| [bmad-brainstorming](sources/bmad/skills/core-tools/bmad-brainstorming/SKILL.md) | 아이디어 탐색 |
| [bmad-architecture](sources/bmad/skills/method/bmad-architecture/SKILL.md) | 설계 결정과 구조 정리 |
| [bmad-retrospective](sources/bmad/skills/method/bmad-retrospective/SKILL.md) | 개발 회고 |
| [bmad-project-context](sources/bmad/skills/method/bmad-project-context/SKILL.md) | 프로젝트 규칙 정리 |

### OpenSpec

이미 OpenSpec을 쓰는 프로젝트에서 변경 제안·명세 대조·보관을 선택한다. 실제 명령 실행에는 openspec CLI와 프로젝트 초기화가 필요하다. [상류 전체 목록](https://github.com/Fission-AI/OpenSpec/tree/0c737dc1b543249b38b0f4716816fcf493d894dd)

| 스킬 | 적용할 일 |
|---|---|
| [openspec-explore](sources/openspec/skills/openspec-explore/SKILL.md) | 요구·대안 탐색 |
| [openspec-propose](sources/openspec/skills/openspec-propose/SKILL.md) | 변경 제안서 작성 |
| [openspec-verify-change](sources/openspec/skills/openspec-verify-change/SKILL.md) | 구현과 명세 대조 |
| [openspec-archive-change](sources/openspec/skills/openspec-archive-change/SKILL.md) | 완료 변경 기록 보관 |

### Vercel Agent Skills

React 조합 패턴은 해당 코드의 설계를 검토할 때 쓴다. writing-guidelines는 실행 시 상류의 최신 글쓰기 기준을 읽는다. [상류 전체 목록](https://github.com/vercel-labs/agent-skills/tree/5a37a6329fbad3666c3207392a6a7c0110e92efb)

| 스킬 | 적용할 일 |
|---|---|
| [composition-patterns](sources/vercel/skills/composition-patterns/SKILL.md) | React 컴포넌트 조합 |
| [writing-guidelines](sources/vercel/skills/writing-guidelines/SKILL.md) | 인터페이스 문구 검토 |

### stack-diagram

아이콘·참조 문서·HTML 템플릿·빌드 스크립트를 함께 보관했다. 로고 조회에는 네트워크, PNG 렌더에는 Playwright·Chromium이 필요하다. [상류 전체 목록](https://github.com/caru-ini/stack-diagram/tree/f6c5785a3349e1baba73026948ffb6c166e71db9)

| 스킬 | 적용할 일 |
|---|---|
| [stack-diagram](sources/diagram/skills/stack-diagram/SKILL.md) | 로고와 연결선을 쓰는 아키텍처 도식 |

### GitHub Spec Kit

다섯 Markdown 양식은 직접 열어 필요한 한 장만 사용할 수 있다. Spec Kit 명령으로 단계별 생성을 하려면 상류의 CLI·프로젝트 설정을 따른다. [상류 전체 목록](https://github.com/github/spec-kit/tree/a55782f1f1e7f2469cb204843c05d1a42fa2fae7)

| 양식 | 적용할 일 |
|---|---|
| [constitution-template](sources/speckit/templates/constitution-template.md) | 프로젝트 원칙 |
| [spec-template](sources/speckit/templates/spec-template.md) | 기능 명세 |
| [plan-template](sources/speckit/templates/plan-template.md) | 구현 계획 |
| [tasks-template](sources/speckit/templates/tasks-template.md) | 작업 목록 |
| [checklist-template](sources/speckit/templates/checklist-template.md) | 검토 체크리스트 |

## 원본과 이용 조건

각 링크는 스킬 폴더 전체 또는 양식 한 파일을 가리킨다. 보조 스크립트는 해당 항목에서 사용할 때 실행한다. 자료실을 갱신할 때는 같은 이름의 스킬이라도 기존 활성 버전과 독립적으로 대조한다.

- Anthropic의 문서 도구는 각 폴더의 LICENSE.txt와 [제3자 고지](sources/anthropic/THIRD_PARTY_NOTICES.md)를, 라이선스 파일이 없는 예제는 [상류 README](sources/anthropic/README.md)의 설명을 함께 본다.
- OpenAI 모음집은 스킬마다 고지가 다르다. 예를 들어 [노트북](sources/openai/skills/.curated/jupyter-notebook/LICENSE.txt)은 Apache 2.0, [Notion 지식 정리](sources/openai/skills/.curated/notion-knowledge-capture/LICENSE.txt)는 Notion Labs의 MIT 조건을 담고 있다.
- Vercel은 [상류 README의 License 절](sources/vercel/README.md#license)에 MIT를 명시한다. stack-diagram은 [프로그램 라이선스](sources/diagram/skills/stack-diagram/LICENSE)와 각 [글꼴의 고지](sources/diagram/skills/stack-diagram/assets/fonts/)를 함께 제공한다. 나머지 모음집의 LICENSE는 해당 출처 폴더에 있다.
