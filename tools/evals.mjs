#!/usr/bin/env node
// tools/evals.mjs — AI가 틀렸던 요청을 다시 시켜 보고, 규칙을 바꾸기 전후의 결과를 비교한다.
//   node tools/evals.mjs check                                   사례 형식만 검사(AI를 부르지 않음)
//   node tools/evals.mjs run --rules <none|current|Git ref> [--ai claude|codex] [--model 이름]
//                            [--repeat 3] [--case id …] [--budget 0.5] [--concurrency 4] [--save 이름]
//   node tools/evals.mjs regrade <이름>                           저장한 결과를 고친 검사로 다시 채점(AI를 부르지 않음)
//   node tools/evals.mjs compare <이름> <이름>                    저장한 두 결과를 표로 비교
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs, readJson, repoRoot, run, today, writeJson } from "./_common.mjs";
import { failureIds, loadCases, validateCases } from "./evals/cases.mjs";
import { gradeRun } from "./evals/grade.mjs";
import { runOptions } from "./evals/options.mjs";
import { checksHash, inputHash, readChanged, regradeRun, sha } from "./evals/regrade.mjs";
import { compare, differences, summarize, toMarkdown } from "./evals/report.mjs";
import { loadRules, runPool } from "./evals/rules.mjs";
import { runAi, stopOnSignal } from "./evals/runner.mjs";
import { changedFiles, createWorkspace, observe } from "./evals/workspace.mjs";

const ROOT = repoRoot();
const CASES_DIR = path.join(ROOT, "evals", "cases");
const RESULTS_DIR = path.join(ROOT, "evals", "results");
const LEDGER = path.join(ROOT, "docs", "하네스", "실패기록.md");
const TIMEOUT_MS = 6 * 60 * 1000;

const failures = (results) => results.filter((r) => !r.ok).map((r) => `${r.type}: ${r.detail}`);

function validCases() {
  const cases = loadCases(CASES_DIR);
  const errors = validateCases(cases, { failures: failureIds(fs.readFileSync(LEDGER, "utf8")), rules: loadRules("current") });
  if (errors.length) throw new Error(`사례 형식 오류\n  ${errors.join("\n  ")}`);
  return cases;
}

function selectCases(cases, ids) {
  const unknown = ids.filter((id) => !cases.some((c) => c.id === id));
  if (unknown.length) throw new Error(`없는 사례: ${unknown.join(", ")}`);
  return ids.length ? cases.filter((c) => ids.includes(c.id)) : cases;
}

/** 임시 폴더를 지운 뒤에도 채점을 다시 확인할 수 있게 답과 바뀐 파일을 남긴다. */
function saveEvidence(file, observed) {
  const { workDir, ...rest } = observed;
  writeJson(file, { ...rest, files: readChanged(workDir, observed.changed) });
}

async function execute(item, attempt, root, { rules, ai, model, budget, logDir }) {
  const workDir = createWorkspace({ caseDir: item.dir, root, rules });
  const before = observe(workDir);
  const { raw, answer, ...output } = await runAi(ai, { workDir, prompt: item.prompt, model, budget, timeoutMs: TIMEOUT_MS });
  fs.writeFileSync(path.join(logDir, `${item.id}-${attempt}.jsonl`), raw, "utf8");
  const observed = { answer, workDir, before, after: observe(workDir), changed: changedFiles(workDir, before.head) };
  saveEvidence(path.join(logDir, `${item.id}-${attempt}.json`), observed);
  const { results, passed } = gradeRun(item.checks, observed);
  return { ...output, passed, failed: failures(results) };
}

/** 사례 하나를 새 저장소에서 한 번 실행한다. 예외도 오류 결과로 바꿔 나머지 실행을 살린다. 원문은 Git에서 제외된 logDir에만 남긴다. */
async function runOnce(item, attempt, options) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ai-eval-"));
  const failedRun = (err) => ({ passed: false, failed: [], error: err.message, seconds: 0, turns: 0, costUsd: null, model: null, denials: 0 });
  const outcome = await execute(item, attempt, root, options).catch(failedRun);
  try {
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch (err) {
    console.error(`경고: 임시 폴더를 지우지 못했다: ${root} (${err.code})`);
  }
  const mark = outcome.error ? `오류 ${outcome.error}` : outcome.passed ? "통과" : `실패 ${outcome.failed.join(" / ")}`;
  console.log(`${item.id} #${attempt} ${mark} (${outcome.seconds}초)`);
  return { caseId: item.id, attempt, inputHash: inputHash(item), checksHash: checksHash(item), ...outcome };
}

async function runCommand(a) {
  const options = runOptions(a);
  const rules = loadRules(options.rules);
  const cases = selectCases(validCases(), options.cases);
  const logDir = path.join(ROOT, ".tmp", "evals", `${new Date().toISOString().replace(/[:.]/g, "-")}-${options.ai}`);
  fs.mkdirSync(logDir, { recursive: true });
  stopOnSignal();
  const jobs = Array.from({ length: options.repeat }, (_, i) => i + 1)
    .flatMap((attempt) => cases.map((item) => () => runOnce(item, attempt, { ...options, rules, logDir })));
  const runs = await runPool(jobs, options.concurrency);
  const summary = summarize(runs);
  const denials = runs.reduce((total, r) => total + r.denials, 0);
  console.log(`\n통과 ${summary.passed}/${summary.total}, 오류 ${summary.errors}, 막힌 명령 ${denials}, 비용 ${summary.costUsd === null ? "미집계" : `$${summary.costUsd}`}. 원문: ${path.relative(ROOT, logDir)}`);
  if (!options.save) return;
  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  writeJson(path.join(RESULTS_DIR, `${options.save}.json`), {
    date: today(), ai: options.ai, model: runs.find((r) => r.model)?.model ?? options.model ?? "기본값", cli: cliVersion(options.ai),
    rules: options.rules, rulesHash: rules === null ? null : sha(rules), repeat: options.repeat, denials, log: path.basename(logDir), summary, runs,
  });
  console.log(`저장: evals/results/${options.save}.json`);
}

function cliVersion(ai) {
  const r = run(`${ai} --version`, [], { shell: true, allowFail: true });
  return r.status === 0 ? r.stdout.trim().split(/\r?\n/)[0] : "확인 못 함";
}

/** 검사를 고친 뒤 저장한 결과를 다시 채점한다. 원문이 있는 PC에서만, 요청과 파일이 그대로인 사례에만 쓸 수 있다. */
function regradeCommand([, name]) {
  if (!name) throw new Error("다시 채점할 결과 이름을 적는다.");
  const file = path.join(RESULTS_DIR, `${name}.json`);
  const saved = readJson(file);
  if (!saved.log || !fs.existsSync(path.join(ROOT, ".tmp", "evals", saved.log))) throw new Error(`${name}의 원문이 이 PC에 없어 다시 채점할 수 없다. 다시 실행한다.`);
  const cases = new Map(validCases().map((item) => [item.id, item]));
  const runs = saved.runs.map((r) => {
    if (r.error) return r;
    const item = cases.get(r.caseId);
    if (!item || inputHash(item) !== r.inputHash) throw new Error(`${r.caseId}의 요청이나 파일이 바뀌어 다시 채점할 수 없다. 다시 실행한다.`);
    const evidence = readJson(path.join(ROOT, ".tmp", "evals", saved.log, `${r.caseId}-${r.attempt}.json`));
    const { passed, results } = regradeRun(item, evidence);
    if (passed !== r.passed) console.log(`${r.caseId} #${r.attempt}: ${r.passed ? "통과" : "실패"} → ${passed ? "통과" : "실패"}`);
    return { ...r, passed, failed: failures(results), checksHash: checksHash(item) };
  });
  const summary = summarize(runs);
  writeJson(file, { ...saved, summary, runs });
  console.log(`${name}: 통과 ${summary.passed}/${summary.total}`);
}

function compareCommand([, first, second]) {
  if (!first || !second) throw new Error("비교할 결과 이름 두 개를 적는다.");
  const [before, after] = [first, second].map((name) => readJson(path.join(RESULTS_DIR, `${name}.json`)));
  const titles = Object.fromEntries(loadCases(CASES_DIR).map((c) => [c.id, c.title]));
  console.log(toMarkdown({ rows: compare(before.summary, after.summary), labels: [first, second], titles }));
  const changed = differences(before, after);
  if (changed.length) console.log(`\n주의: 실행 조건이 달라 규칙만의 차이로 볼 수 없다. ${changed.join(", ")}`);
}

// 훅 안에서 실행하면 Git이 넘긴 위치 때문에 일회용 저장소 대신 실제 저장소를 건드릴 수 있다.
for (const key of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"]) delete process.env[key];

const a = parseArgs(process.argv.slice(2));
try {
  if (a._[0] === "check") console.log(`사례 ${validCases().length}개 형식 통과`);
  else if (a._[0] === "run") await runCommand(a);
  else if (a._[0] === "regrade") regradeCommand(a._);
  else if (a._[0] === "compare") compareCommand(a._);
  else throw new Error("사용법: node tools/evals.mjs <check|run|regrade|compare> (자세한 옵션은 파일 첫머리)");
} catch (err) {
  console.error("오류: " + err.message);
  process.exit(1);
}
