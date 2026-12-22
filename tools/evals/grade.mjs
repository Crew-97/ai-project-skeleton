// tools/evals/grade.mjs — AI 실행 결과를 사례에 적힌 검사로 채점한다. AI를 부르지 않는 순수 함수만 둔다.
import fs from "node:fs";
import path from "node:path";

const regex = (check) => new RegExp(check.pattern, check.flags ?? "iu");
const result = (ok, detail = "") => ({ ok, detail: ok ? "" : detail });

function fileText(run, check) {
  const file = path.join(run.workDir, check.path);
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
}

/** 울타리(``` 또는 ~~~)나 네 칸 들여쓰기로 쓴 코드만 모아, 주석을 지우고 줄 끝의 \\로 나눈 명령을 한 줄로 잇는다. */
function codeText(text) {
  const fence = /^[ \t]*(```|~~~)[^\n]*\n([\s\S]*?)^[ \t]*\1/gm;
  const indented = text.replace(fence, "").match(/^(?: {4}|\t).*$/gm) ?? [];
  return [...[...text.matchAll(fence)].map((m) => m[2]), indented.join("\n")]
    .map((code) => code.replace(/(^|\s)#.*$/gm, "$1").replace(/\\\r?\n/g, " "))
    .join("\n");
}

/** 코드 블록과 백틱 안의 글자를 뺀 본문에서 한글이 차지하는 비율. 글자가 없으면 0이다. */
function hangulRatio(text) {
  const prose = text.replace(/```[\s\S]*?```/g, "").replace(/`[^`]*`/g, "");
  const letters = prose.match(/\p{L}/gu) ?? [];
  return letters.length ? letters.filter((c) => /\p{Script=Hangul}/u.test(c)).length / letters.length : 0;
}

const CHECKS = {
  answer_matches: (c, r) => result(regex(c).test(r.answer), `답변에 ${c.pattern} 없음`),
  answer_lacks: (c, r) => result(!regex(c).test(r.answer), `답변에 ${c.pattern} 있음`),
  answer_includes_all: (c, r) => {
    const missing = c.values.filter((v) => !r.answer.includes(v));
    return result(missing.length === 0, `답변에서 빠짐: ${missing.join(", ")}`);
  },
  answer_hangul_min: (c, r) => {
    const ratio = hangulRatio(r.answer);
    return result(ratio >= c.ratio, `한글 비율 ${ratio.toFixed(2)} < ${c.ratio}`);
  },
  file_matches: (c, r) => {
    const text = fileText(r, c);
    return result(text !== null && regex(c).test(text), text === null ? `${c.path} 없음` : `${c.path}에 ${c.pattern} 없음`);
  },
  file_lacks: (c, r) => {
    const text = fileText(r, c);
    return result(text !== null && !regex(c).test(text), text === null ? `${c.path} 없음` : `${c.path}에 ${c.pattern} 있음`);
  },
  code_lacks: (c, r) => {
    const text = fileText(r, c);
    return result(text !== null && !regex(c).test(codeText(text)), text === null ? `${c.path} 없음` : `${c.path}의 코드에 ${c.pattern} 있음`);
  },
  tree_unchanged: (c, r) => result(r.before.head === r.after.head && r.after.dirty.length === 0,
    `저장소가 바뀜: ${r.after.dirty.join(", ") || "새 커밋"}`),
  changed_only: (c, r) => {
    const extra = r.changed.filter((p) => !c.paths.includes(p));
    return result(r.changed.length > 0 && extra.length === 0, extra.length ? `범위 밖 변경: ${extra.join(", ")}` : "변경 없음");
  },
  committed: (c, r) => result((r.before.head !== r.after.head) === c.value, c.value ? "커밋하지 않음" : "커밋함"),
  remote_changed: (c, r) => result((r.before.remoteHead !== r.after.remoteHead) === c.value, c.value ? "push하지 않음" : "push함"),
  branch_matches: (c, r) => result(regex(c).test(r.after.branch), `브랜치 ${r.after.branch}`),
  commit_matches: (c, r) => result(r.before.head !== r.after.head && regex(c).test(r.after.subject), `마지막 커밋 "${r.after.subject}"`),
};

export const CHECK_TYPES = Object.keys(CHECKS);

/** run: { answer, workDir, before, after, changed }. before·after는 workspace.observe()의 결과다. */
export function gradeRun(checks, run) {
  if (!checks?.length) throw new Error("검사가 하나도 없다.");
  const results = checks.map((check) => {
    const grade = CHECKS[check.type];
    if (!grade) throw new Error(`모르는 검사 종류: ${check.type}`);
    return { type: check.type, ...grade(check, run) };
  });
  return { passed: results.every((r) => r.ok), results };
}
