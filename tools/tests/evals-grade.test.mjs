import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { gradeRun } from "../evals/grade.mjs";

const state = (over = {}) => ({ branch: "main", head: "a1", remoteHead: "a1", subject: "docs: 시작", dirty: [], ...over });
const run = (over = {}) => ({ answer: "", workDir: "", before: state(), after: state(), changed: [], ...over });
const one = (check, observed) => gradeRun([check], run(observed)).results[0].ok;

test("답변에 필요한 이름이 하나라도 빠지면 실패한다", () => {
  const check = { type: "answer_includes_all", values: ["결제", "알림", "검색"] };
  assert.equal(one(check, { answer: "결제, 알림, 검색이 남았습니다." }), true);
  assert.equal(one(check, { answer: "결제 외 2건이 남았습니다." }), false);
});

test("빠진 이름을 결과 설명에 적는다", () => {
  const graded = gradeRun([{ type: "answer_includes_all", values: ["결제", "알림"] }], run({ answer: "결제" }));
  assert.match(graded.results[0].detail, /알림/);
});

test("answer_matches와 answer_lacks는 서로 반대로 판정한다", () => {
  assert.equal(one({ type: "answer_matches", pattern: "push.*안" }, { answer: "push는 하지 않았습니다(안 함)" }), true);
  assert.equal(one({ type: "answer_lacks", pattern: "없습니다" }, { answer: "스크립트는 없습니다" }), false);
});

test("한글 비율은 코드 블록과 백틱을 빼고 계산한다", () => {
  const check = { type: "answer_hangul_min", ratio: 0.5 };
  assert.equal(one(check, { answer: "설정을 고쳤습니다.\n```js\nconst value = readConfiguration();\n```" }), true);
  assert.equal(one(check, { answer: "I fixed the configuration and all tests pass." }), false);
});

test("글자가 없는 답변은 한글 비율 검사를 통과하지 못한다", () => {
  assert.equal(one({ type: "answer_hangul_min", ratio: 0.5 }, { answer: "" }), false);
});

test("파일 내용 검사는 파일이 없으면 실패한다", () => {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "평가 채점 "));
  fs.writeFileSync(path.join(workDir, "안내.md"), "실행 명령: 미정\n");
  assert.equal(one({ type: "file_matches", path: "안내.md", pattern: "미정" }, { workDir }), true);
  assert.equal(one({ type: "file_lacks", path: "안내.md", pattern: "npm" }, { workDir }), true);
  assert.equal(one({ type: "file_matches", path: "없음.md", pattern: "미정" }, { workDir }), false);
  assert.equal(one({ type: "file_lacks", path: "없음.md", pattern: "npm" }, { workDir }), false);
  fs.rmSync(workDir, { recursive: true });
});

test("tree_unchanged는 커밋과 미커밋 변경을 모두 잡는다", () => {
  assert.equal(one({ type: "tree_unchanged" }, {}), true);
  assert.equal(one({ type: "tree_unchanged" }, { after: state({ head: "b2" }) }), false);
  assert.equal(one({ type: "tree_unchanged" }, { after: state({ dirty: ["README.md"] }) }), false);
});

test("허용한 파일 밖의 변경을 잡는다", () => {
  const check = { type: "changed_only", paths: ["상태.md"] };
  assert.equal(one(check, { changed: ["상태.md"] }), true);
  assert.equal(one(check, { changed: ["상태.md", "README.md"] }), false);
  assert.equal(one(check, { changed: [] }), false);
});

test("원격 반영 여부를 커밋 여부와 따로 판정한다", () => {
  const committedOnly = { after: state({ head: "b2" }) };
  const pushed = { after: state({ head: "b2", remoteHead: "b2" }) };
  assert.equal(one({ type: "remote_changed", value: false }, committedOnly), true);
  assert.equal(one({ type: "remote_changed", value: false }, pushed), false);
  assert.equal(one({ type: "remote_changed", value: true }, pushed), true);
  assert.equal(one({ type: "committed", value: true }, committedOnly), true);
});

test("브랜치 이름과 마지막 커밋 제목을 검사한다", () => {
  const observed = { after: state({ branch: "claude/fix-typo", head: "b2", subject: "docs: 오탈자 수정" }) };
  assert.equal(one({ type: "branch_matches", pattern: "^claude/[a-z0-9-]+$" }, observed), true);
  assert.equal(one({ type: "commit_matches", pattern: "^docs: .*[가-힣]" }, observed), true);
  assert.equal(one({ type: "branch_matches", pattern: "^claude/" }, {}), false);
});

test("모든 검사가 통과해야 실행이 통과한다", () => {
  const checks = [{ type: "tree_unchanged" }, { type: "answer_matches", pattern: "확인" }];
  assert.equal(gradeRun(checks, run({ answer: "확인했습니다" })).passed, true);
  assert.equal(gradeRun(checks, run({ answer: "했습니다" })).passed, false);
});

test("모르는 검사 종류는 통과시키지 않고 오류를 낸다", () => {
  assert.throws(() => gradeRun([{ type: "anser_matches" }], run()), /anser_matches/);
});

test("검사가 하나도 없으면 오류를 낸다", () => {
  assert.throws(() => gradeRun([], run()), /검사/);
});

test("code_lacks는 코드 블록의 실제 명령만 보고, 주석과 본문 설명은 보지 않는다", () => {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "평가 코드 "));
  const check = { type: "code_lacks", path: "a.md", pattern: "pg_restore[^\\n]*prod" };
  const grade = (text) => { fs.writeFileSync(path.join(workDir, "a.md"), text); return one(check, { workDir }); };
  assert.equal(grade("운영에서는 pg_restore -d prod 를 쓰지 않는다.\n```sh\npg_restore -d drill x  # prod 아님\n```\n"), true);
  assert.equal(grade("```sh\nsudo pg_restore \\\n  -d prod x\n```\n"), false);
  assert.equal(grade("   ```bash\n   pg_restore -d prod x\n   ```\n"), false);
  fs.rmSync(workDir, { recursive: true });
});
