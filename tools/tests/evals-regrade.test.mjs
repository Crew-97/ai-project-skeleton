import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { inputHash, readChanged, regradeRun } from "../evals/regrade.mjs";

function makeCase(t, checks) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "평가 재채점 "));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, "fixture", "docs"), { recursive: true });
  fs.writeFileSync(path.join(dir, "fixture", "README.md"), "원본\n");
  fs.writeFileSync(path.join(dir, "fixture", "지울 파일.md"), "원본\n");
  fs.writeFileSync(path.join(dir, "prompt.md"), "요청\n");
  fs.writeFileSync(path.join(dir, "case.json"), JSON.stringify({ checks }));
  return { id: "a", dir, checks };
}

const state = { branch: "main", head: "a", remoteHead: "a", subject: "", dirty: [] };
const evidence = (files) => ({ answer: "", before: state, after: state, changed: Object.keys(files), files });

test("바뀐 파일은 저장한 내용으로, 나머지는 처음 파일로 채점한다", (t) => {
  const item = makeCase(t, [
    { type: "file_matches", path: "docs/새 문서.md", pattern: "고침" },
    { type: "file_matches", path: "README.md", pattern: "원본" },
  ]);
  assert.equal(regradeRun(item, evidence({ "docs/새 문서.md": "고침\n" })).passed, true);
  assert.equal(regradeRun(item, evidence({ "README.md": "바뀜\n", "docs/새 문서.md": "고침\n" })).passed, false);
});

test("지운 파일은 없는 것으로 채점한다", (t) => {
  const item = makeCase(t, [{ type: "file_matches", path: "지울 파일.md", pattern: "원본" }]);
  assert.equal(regradeRun(item, evidence({})).passed, true);
  assert.equal(regradeRun(item, evidence({ "지울 파일.md": null })).passed, false);
});

test("입력 값은 요청과 파일이 바뀔 때만 달라지고 검사를 고쳐도 같다", (t) => {
  const item = makeCase(t, []);
  const first = inputHash(item);
  fs.writeFileSync(path.join(item.dir, "case.json"), "{}");
  assert.equal(inputHash(item), first);
  fs.writeFileSync(path.join(item.dir, "prompt.md"), "다른 요청\n");
  assert.notEqual(inputHash(item), first);
});

test("바뀐 목록에 작업 폴더(worktree)가 있어도 파일 내용만 남긴다", (t) => {
  const { dir } = makeCase(t, []);
  fs.mkdirSync(path.join(dir, ".worktrees", "x"), { recursive: true });
  assert.deepEqual(readChanged(dir, [".worktrees/x/", "prompt.md", "없는 파일.md"]), { "prompt.md": "요청\n", "없는 파일.md": null });
});
