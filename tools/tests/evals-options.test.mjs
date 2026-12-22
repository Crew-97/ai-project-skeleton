import assert from "node:assert/strict";
import test from "node:test";
import { runOptions } from "../evals/options.mjs";

const options = (over) => runOptions({ _: ["run"], rules: "none", ...over });

test("적지 않은 값은 기본값을 쓴다", () => {
  const o = options({});
  assert.deepEqual([o.ai, o.repeat, o.concurrency, o.budget, o.cases], ["claude", 3, 4, 0.5, []]);
});

test("사례는 하나든 여럿이든 목록으로 받는다", () => {
  assert.deepEqual(options({ case: "a" }).cases, ["a"]);
  assert.deepEqual(options({ case: ["a", "b"] }).cases, ["a", "b"]);
});

test("숫자가 아니거나 0 이하이면 실행하지 않는다", () => {
  for (const bad of [{ repeat: "abc" }, { repeat: "0" }, { concurrency: "-1" }, { budget: true }]) assert.throws(() => options(bad));
});

test("오타가 난 옵션을 무시하지 않는다", () => {
  assert.throws(() => options({ cases: "a" }), /cases/);
  assert.throws(() => runOptions({ _: ["run"] }), /rules/);
});

test("저장 이름으로 결과 폴더 밖을 가리킬 수 없다", () => {
  assert.equal(options({ save: "2026-12-22-before" }).save, "2026-12-22-before");
  for (const bad of ["../밖", "a/b", "a\\b", "..", true]) assert.throws(() => options({ save: bad }), /save/);
});
