// tools/evals/report.mjs — 여러 번 실행한 채점 결과를 사례별로 모으고 두 조건을 비교한다.

const sum = (values) => values.reduce((total, value) => total + value, 0);

function summarizeCase(id, runs) {
  const graded = runs.filter((r) => !r.error);
  return {
    id,
    inputHash: runs[0].inputHash,
    checksHash: runs[0].checksHash,
    passed: graded.filter((r) => r.passed).length,
    total: graded.length,
    errors: runs.length - graded.length,
    failed: [...new Set(graded.flatMap((r) => r.failed))],
  };
}

/** 실행 오류는 규칙을 어긴 것이 아니므로 통과율의 분모에서 뺀다. 대신 오류가 있는 사례는 전후를 판정하지 않는다. */
export function summarize(runs) {
  const ids = [...new Set(runs.map((r) => r.caseId))];
  const cases = ids.map((id) => summarizeCase(id, runs.filter((r) => r.caseId === id)));
  const costs = runs.map((r) => r.costUsd);
  return {
    cases,
    passed: sum(cases.map((c) => c.passed)),
    total: sum(cases.map((c) => c.total)),
    errors: sum(cases.map((c) => c.errors)),
    seconds: sum(runs.map((r) => r.seconds)),
    costUsd: costs.some((c) => c === null) ? null : Math.round(sum(costs) * 10000) / 10000,
  };
}

// 같은 요청도 실행마다 결과가 달라진다. 두 번 이상 차이가 날 때만 좋아졌거나 나빠졌다고 한다(반올림 오차를 빼려고 2보다 조금 작게 둔다).
const MIN_RUNS = 1.99;

function verdict(before, after) {
  if (!before?.total || !after?.total || before.errors || after.errors || before.inputHash !== after.inputHash || before.checksHash !== after.checksHash) return "비교 불가";
  const change = after.passed / after.total - before.passed / before.total;
  if (change === 0) return "같음";
  if (Math.abs(change) * Math.min(before.total, after.total) < MIN_RUNS) return "차이 작음";
  return change > 0 ? "좋아짐" : "나빠짐";
}

export function compare(before, after) {
  const ids = [...new Set([...before.cases, ...after.cases].map((c) => c.id))];
  return ids.map((id) => {
    const pair = [before, after].map((s) => s.cases.find((c) => c.id === id));
    return { id, before: pair[0], after: pair[1], verdict: verdict(...pair) };
  });
}

const CONDITIONS = ["ai", "model", "cli", "repeat"];

/** 규칙 말고 달라진 실행 조건. 하나라도 있으면 규칙만의 차이로 볼 수 없다. */
export function differences(before, after) {
  return CONDITIONS.filter((key) => before[key] !== after[key]).map((key) => `${key}: ${before[key]} → ${after[key]}`);
}

const count = (c) => (c ? `${c.passed}/${c.total}${c.errors ? ` (오류 ${c.errors})` : ""}` : "없음");

export function toMarkdown({ rows, labels, titles }) {
  const compared = rows.filter((r) => r.verdict !== "비교 불가");
  const total = (side) => `${sum(compared.map((r) => r[side].passed))}/${sum(compared.map((r) => r[side].total))}`;
  return [
    `| 사례 | ${labels[0]} | ${labels[1]} | 판정 |`,
    "|---|---:|---:|---|",
    ...rows.map((r) => `| ${titles[r.id] ?? r.id} | ${count(r.before)} | ${count(r.after)} | ${r.verdict} |`),
    `| 합계(비교한 사례 ${compared.length}개) | ${total("before")} | ${total("after")} | |`,
  ].join("\n");
}
