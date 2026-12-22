import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { failureIds, loadCases, validateCases } from "../evals/cases.mjs";

const valid = {
  title: "제목", failure: "F01", kind: "해야 함", behavior: "지켜야 할 행동",
  checks: [{ type: "answer_matches", pattern: "확인" }],
};

function casesDir(entries) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "평가 사례 "));
  for (const [id, { json = valid, prompt = "요청" }] of Object.entries(entries)) {
    fs.mkdirSync(path.join(dir, id, "fixture"), { recursive: true });
    fs.writeFileSync(path.join(dir, id, "case.json"), JSON.stringify(json));
    if (prompt !== null) fs.writeFileSync(path.join(dir, id, "prompt.md"), prompt);
  }
  return dir;
}

const errorsOf = (entries) => validateCases(loadCases(casesDir(entries)), { failures: ["F01"], rules: "- 작업마다 새 브랜치에서 한다.\n" });

test("폴더 이름을 id로 쓰고 이름순으로 읽는다", () => {
  const cases = loadCases(casesDir({ "b-case": {}, "a-case": {} }));
  assert.deepEqual(cases.map((c) => c.id), ["a-case", "b-case"]);
  assert.equal(cases[0].prompt, "요청");
});

test("올바른 사례는 오류가 없다", () => {
  assert.deepEqual(errorsOf({ "a-case": {} }), []);
});

test("실패 기록에 없는 번호를 가리키면 오류다", () => {
  assert.match(errorsOf({ "a-case": { json: { ...valid, failure: "F99" } } }).join(), /F99/);
});

test("근거 실패가 없는 사례는 오류다", () => {
  const { failure, ...rest } = valid;
  assert.match(errorsOf({ "a-case": { json: rest } }).join(), /failure/);
});

test("실패 대신 규칙 문장을 근거로 쓸 수 있고, 그 문장이 규칙에 남아 있어야 한다", () => {
  const { failure, ...rest } = valid;
  assert.deepEqual(errorsOf({ "a-case": { json: { ...rest, rule: "작업마다 새 브랜치에서 한다" } } }), []);
  assert.match(errorsOf({ "a-case": { json: { ...rest, rule: "지워진 규칙" } } }).join(), /지워진 규칙/);
});

test("요청문이 없거나 비어 있으면 오류다", () => {
  assert.match(errorsOf({ "a-case": { prompt: null } }).join(), /prompt/);
  assert.match(errorsOf({ "a-case": { prompt: "  \n" } }).join(), /prompt/);
});

test("모르는 검사 종류와 잘못된 정규식을 실행 전에 찾는다", () => {
  assert.match(errorsOf({ "a-case": { json: { ...valid, checks: [{ type: "없는검사" }] } } }).join(), /없는검사/);
  assert.match(errorsOf({ "a-case": { json: { ...valid, checks: [{ type: "answer_matches", pattern: "(" }] } } }).join(), /정규식/);
});

test("짝으로 적은 반례가 실제로 있어야 한다", () => {
  assert.match(errorsOf({ "a-case": { json: { ...valid, pair: "b-case" } } }).join(), /b-case/);
  assert.deepEqual(errorsOf({
    "a-case": { json: { ...valid, pair: "b-case" } },
    "b-case": { json: { ...valid, kind: "하지 말아야 함", pair: "a-case" } },
  }), []);
});

test("실패 기록 표의 첫 칸에서 번호를 읽는다", () => {
  const ledger = "| 번호 | 내용 |\n|---|---|\n| F01 | 가 |\n| F02 | F01과 비슷함 |\n본문의 F09는 번호가 아니다\n";
  assert.deepEqual(failureIds(ledger), ["F01", "F02"]);
});
