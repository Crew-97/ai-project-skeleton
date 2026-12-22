import assert from "node:assert/strict";
import test from "node:test";
import { loadRules, runPool } from "../evals/rules.mjs";

test("none은 규칙 없음이다", () => {
  assert.equal(loadRules("none"), null);
});

test("current는 작업 중인 규칙을 읽고 자리표시자를 채운다", () => {
  const rules = loadRules("current");
  assert.match(rules, /공통 작업 규칙/);
  assert.doesNotMatch(rules, /\{\{[A-Z_]+\}\}/);
});

test("Git ref를 주면 그 시점의 규칙을 읽는다", () => {
  assert.match(loadRules("HEAD"), /공통 작업 규칙/);
  assert.throws(() => loadRules("없는-ref"), /없는-ref/);
});

test("동시에 실행하는 수를 지키고 순서대로 결과를 돌려준다", async () => {
  let active = 0, peak = 0;
  const jobs = [30, 5, 20, 1].map((ms, i) => async () => {
    peak = Math.max(peak, ++active);
    await new Promise((done) => setTimeout(done, ms));
    active--;
    return i;
  });
  assert.deepEqual(await runPool(jobs, 2), [0, 1, 2, 3]);
  assert.equal(peak, 2);
});
