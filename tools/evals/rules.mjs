// tools/evals/rules.mjs — 비교할 규칙을 고르고, 여러 실행을 정한 수만큼 동시에 돌린다.
import fs from "node:fs";
import path from "node:path";
import { repoRoot, replaceTokens, run } from "../_common.mjs";

// 템플릿 저장소에서 바로 시험할 때 자리표시자를 채우는 예시 값이다. 생성된 프로젝트에는 자리표시자가 없다.
const SAMPLE_VALUES = {
  PROJECT_NAME: "예시 프로젝트",
  PROJECT_PURPOSE: "팀의 할 일을 관리하는 웹 서비스",
  AI_PREFIX_CODEX: "codex/",
  AI_PREFIX_CLAUDE: "claude/",
};

/** none: 규칙 없음 · current: 작업 중인 AGENTS.md · 그 밖의 값: 해당 Git ref의 AGENTS.md */
export function loadRules(source) {
  if (source === "none") return null;
  const root = repoRoot();
  const text = source === "current"
    ? fs.readFileSync(path.join(root, "AGENTS.md"), "utf8")
    : run("git", ["show", `${source}:AGENTS.md`], { cwd: root }).stdout;
  return replaceTokens(text, SAMPLE_VALUES);
}

export async function runPool(jobs, limit) {
  const results = new Array(jobs.length);
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const index = next++;
      results[index] = await jobs[index]();
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, jobs.length) }, worker));
  return results;
}
