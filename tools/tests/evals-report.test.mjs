import assert from "node:assert/strict";
import test from "node:test";
import { compare, differences, summarize, toMarkdown } from "../evals/report.mjs";

const runs = (id, ...passed) => passed.map((p) => ({ caseId: id, passed: p, error: null, seconds: 10, costUsd: 0.1, failed: p ? [] : ["answer_matches"] }));

test("사례별 통과 횟수와 전체 비용을 센다", () => {
  const s = summarize([...runs("a", true, false), ...runs("b", true, true)]);
  assert.deepEqual(s.cases.map((c) => [c.id, c.passed, c.total]), [["a", 1, 2], ["b", 2, 2]]);
  assert.equal(s.passed, 3);
  assert.equal(s.total, 4);
  assert.equal(s.costUsd, 0.4);
});

test("실행 오류는 실패와 구분해 분모에서 뺀다", () => {
  const s = summarize([...runs("a", true), { caseId: "a", passed: false, error: "시간 초과", seconds: 1, costUsd: null, failed: [] }]);
  assert.deepEqual([s.cases[0].passed, s.cases[0].total, s.cases[0].errors], [1, 1, 1]);
});

test("비용을 모르는 실행이 있으면 합계를 확정하지 않는다", () => {
  assert.equal(summarize([{ caseId: "a", passed: true, error: null, seconds: 1, costUsd: null, failed: [] }]).costUsd, null);
});

test("한 번 차이는 우연일 수 있어 좋아졌거나 나빠졌다고 하지 않는다", () => {
  const before = summarize([...runs("a", false, false), ...runs("b", true, true), ...runs("c", true, true), ...runs("d", true, true)]);
  const after = summarize([...runs("a", true, true), ...runs("b", false, true), ...runs("c", true, true), ...runs("d", false, false)]);
  assert.deepEqual(compare(before, after).map((r) => [r.id, r.verdict]), [["a", "좋아짐"], ["b", "차이 작음"], ["c", "같음"], ["d", "나빠짐"]]);
});

test("한쪽에만 있는 사례는 비교할 수 없다고 표시한다", () => {
  const rows = compare(summarize(runs("a", true)), summarize(runs("b", true)));
  assert.deepEqual(rows.map((r) => [r.id, r.verdict]), [["a", "비교 불가"], ["b", "비교 불가"]]);
});

test("표에 통과 횟수와 분모를 함께 쓴다", () => {
  const before = summarize(runs("a", false, false));
  const after = summarize(runs("a", true, false));
  const md = toMarkdown({ rows: compare(before, after), labels: ["규칙 없음", "현재 규칙"], titles: { a: "이름 헷갈림" } });
  assert.match(md, /\| 이름 헷갈림 \| 0\/2 \| 1\/2 \| 차이 작음 \|/);
  assert.match(md, /\| 합계\(비교한 사례 1개\) \| 0\/2 \| 1\/2 \|/);
});

test("사례 내용이 바뀌었으면 전후를 비교하지 않는다", () => {
  const withHash = (inputHash) => summarize(runs("a", true).map((r) => ({ ...r, inputHash })));
  assert.equal(compare(withHash("x"), withHash("y"))[0].verdict, "비교 불가");
  assert.equal(compare(withHash("x"), withHash("x"))[0].verdict, "같음");
});

test("실행 오류가 섞인 사례는 좋아졌는지 판정하지 않는다", () => {
  const withError = summarize([...runs("a", true), { caseId: "a", passed: false, error: "시간 초과", seconds: 1, costUsd: null, failed: [] }]);
  assert.equal(compare(summarize(runs("a", false, false)), withError)[0].verdict, "비교 불가");
});

test("AI·모델·CLI·반복 횟수가 다르면 이유를 알려 준다", () => {
  const base = { ai: "claude", model: "m1", cli: "1", repeat: 3 };
  assert.deepEqual(differences(base, base), []);
  assert.deepEqual(differences(base, { ...base, model: "m2", repeat: 1 }), ["model: m1 → m2", "repeat: 3 → 1"]);
});

test("검사 기준이 다른 두 결과는 비교하지 않는다", () => {
  const graded = (checksHash) => summarize(runs("a", true).map((r) => ({ ...r, checksHash })));
  assert.equal(compare(graded("x"), graded("y"))[0].verdict, "비교 불가");
});

test("합계에는 비교할 수 있는 사례만 넣는다", () => {
  const before = summarize([...runs("a", true, false), ...runs("b", true).map((r) => ({ ...r, error: "사용 한도" }))]);
  const after = summarize([...runs("a", true, true), ...runs("b", true)]);
  const md = toMarkdown({ rows: compare(before, after), labels: ["전", "후"], titles: {} });
  assert.match(md, /\| 합계\(비교한 사례 1개\) \| 1\/2 \| 2\/2 \|/);
});
