// tools/evals/regrade.mjs — 저장해 둔 답과 파일을 지금의 검사로 다시 채점한다. AI를 다시 부르지 않는다.
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { hashFile, walk } from "../_common.mjs";
import { gradeRun } from "./grade.mjs";

export const sha = (text) => createHash("sha256").update(text).digest("hex").slice(0, 12);

/** AI에게 준 요청과 파일의 값. 검사(case.json)는 넣지 않아, 검사만 고쳤을 때 다시 채점할 수 있다. */
export function inputHash(item) {
  const files = walk(item.dir).map((f) => [path.relative(item.dir, f).split(path.sep).join("/"), hashFile(f)]);
  return sha(files.filter(([name]) => name !== "case.json").map((pair) => pair.join(":")).join("\n"));
}

export const checksHash = (item) => sha(JSON.stringify(item.checks));

/** 바뀐 파일의 내용. 지운 파일은 null로 두고, 안에 만든 작업 폴더(worktree) 같은 폴더는 뺀다. */
export function readChanged(workDir, changed) {
  const entries = changed.flatMap((name) => {
    const file = path.join(workDir, name);
    if (!fs.existsSync(file)) return [[name, null]];
    return fs.statSync(file).isDirectory() ? [] : [[name, fs.readFileSync(file, "utf8")]];
  });
  return Object.fromEntries(entries);
}

/** evidence: 실행 때 저장한 { answer, before, after, changed, files }. 지운 파일의 내용은 null이다. */
export function regradeRun(item, evidence) {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-eval-regrade-"));
  try {
    fs.cpSync(path.join(item.dir, "fixture"), workDir, { recursive: true });
    for (const [name, text] of Object.entries(evidence.files)) {
      const file = path.join(workDir, name);
      if (text === null) { fs.rmSync(file, { force: true }); continue; }
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, text, "utf8");
    }
    return gradeRun(item.checks, { ...evidence, workDir });
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}
