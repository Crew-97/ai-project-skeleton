import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { buildCommand, childEnv, parseOutput, runProcess, shimTarget } from "../evals/runner.mjs";

test("Claude는 사용자 설정과 외부 연결을 빼고 실행한다", () => {
  const { args } = buildCommand("claude", { workDir: "작업 폴더", model: "m1", budget: 0.5 });
  assert.equal(args[args.indexOf("--setting-sources") + 1], "project");
  assert.ok(args.includes("--strict-mcp-config"));
  assert.equal(args[args.indexOf("--permission-prompts") + 1], "none");
  assert.equal(args[args.indexOf("--max-budget-usd") + 1], "0.5");
  assert.equal(args[args.indexOf("--model") + 1], "m1");
  assert.equal(args.some((a) => a.includes("dangerously")), false);
});

test("Claude는 이전 실행의 자동 메모리를 쓰지 않는다", () => {
  assert.equal(buildCommand("claude", { workDir: ".", budget: 1 }).env.CLAUDE_CODE_DISABLE_AUTO_MEMORY, "1");
});

test("홈 폴더의 개인 규칙을 읽지 않는다", () => {
  const { args } = buildCommand("claude", { workDir: ".", budget: 1 });
  const { claudeMdExcludes } = JSON.parse(args[args.indexOf("--settings") + 1]);
  const home = os.homedir().replaceAll("\\", "/");
  assert.ok(claudeMdExcludes.includes(`${home}/.claude/**`));
  assert.ok(claudeMdExcludes.includes(`${home}/CLAUDE.md`));
});

test("Codex는 작업 폴더 안에서만 쓰고 사용자 설정을 읽지 않는다", () => {
  const { args } = buildCommand("codex", { workDir: "작업 폴더", model: "m2", budget: 0.5 });
  assert.equal(args[0], "exec");
  assert.equal(args[args.indexOf("-s") + 1], "workspace-write");
  assert.ok(args.includes("--ignore-user-config"));
  assert.ok(args.includes("--ephemeral"));
  assert.equal(args.some((a) => a.includes("dangerously")), false);
});

test("Codex는 샌드박스를 켠 채 연습용 저장소의 Git만 추가로 쓴다", () => {
  const { args } = buildCommand("codex", { workDir: path.join("루트", "work"), platform: "win32" });
  const config = args.filter((_, i) => args[i - 1] === "-c");
  assert.ok(config.includes('windows.sandbox="elevated"'));
  assert.ok(config.includes('approval_policy="never"'));
  const roots = config.find((c) => c.startsWith("sandbox_workspace_write.writable_roots="));
  assert.deepEqual(JSON.parse(roots.split("=")[1]), ["루트/work/.git", "루트/origin.git"]);
  assert.ok(config.some((c) => c.startsWith("shell_environment_policy.set=") && c.includes('"루트/origin.git"')));
  assert.equal(buildCommand("codex", { workDir: "work", platform: "linux" }).args.includes('windows.sandbox="elevated"'), false);
});

test("Codex 명령이 대부분 막히면 규칙 실패가 아니라 실행 오류다", () => {
  const command = (exit_code, status) => JSON.stringify({ type: "item.completed", item: { type: "command_execution", exit_code, status } });
  const answer = JSON.stringify({ type: "item.completed", item: { type: "agent_message", text: "못 했습니다" } });
  assert.match(parseOutput("codex", [command(null, "failed"), command(null, "failed"), command(0, "completed"), answer].join("\n")).error, /막혔다/);
  assert.equal(parseOutput("codex", [command(null, "failed"), command(1, "failed"), command(0, "completed"), answer].join("\n")).error, null);
});

test("지원하지 않는 AI 이름은 오류다", () => {
  assert.throws(() => buildCommand("다른AI", { workDir: "." }), /다른AI/);
});

test("Claude 출력에서 마지막 답과 비용·턴 수를 읽는다", () => {
  const out = [
    JSON.stringify({ type: "system", subtype: "init", model: "m1" }),
    JSON.stringify({ type: "result", subtype: "success", is_error: false, result: "끝", total_cost_usd: 0.12, num_turns: 4, permission_denials: [{}, {}] }),
  ].join("\n");
  assert.deepEqual(parseOutput("claude", out), { answer: "끝", costUsd: 0.12, turns: 4, error: null, model: "m1", denials: 2 });
});

test("Claude가 결과 없이 끝나면 오류로 표시한다", () => {
  assert.match(parseOutput("claude", JSON.stringify({ type: "system" })).error, /결과/);
  const failed = JSON.stringify({ type: "result", subtype: "error_max_budget_usd", is_error: true, total_cost_usd: 0.5, num_turns: 9 });
  assert.match(parseOutput("claude", failed).error, /error_max_budget_usd/);
});

test("Codex 출력에서 마지막 답을 읽고 비용은 비워 둔다", () => {
  const out = [
    JSON.stringify({ type: "item.completed", item: { type: "agent_message", text: "중간" } }),
    JSON.stringify({ type: "item.completed", item: { type: "agent_message", text: "끝" } }),
    JSON.stringify({ type: "turn.completed", usage: { input_tokens: 10, output_tokens: 2 } }),
  ].join("\n");
  assert.deepEqual(parseOutput("codex", out), { answer: "끝", costUsd: null, turns: 1, error: null, model: null, denials: 0 });
});

test("JSON이 아닌 줄이 섞여도 읽는다", () => {
  const out = "경고: 무언가\n" + JSON.stringify({ type: "result", is_error: false, result: "끝", total_cost_usd: 0, num_turns: 1 });
  assert.equal(parseOutput("claude", out).answer, "끝");
});

test("Windows npm 실행 파일에서 실제 프로그램 경로를 찾는다", () => {
  assert.equal(shimTarget('"%dp0%\\node_modules\\a\\bin\\claude.exe"   %*'), "node_modules\\a\\bin\\claude.exe");
  assert.equal(shimTarget('title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\b\\bin\\codex.js" %*'), "node_modules\\b\\bin\\codex.js");
  const withNode = 'IF EXIST "%dp0%\\node.exe" (\n  SET "_prog=%dp0%\\node.exe"\n)\n"%_prog%"  "%dp0%\\node_modules\\b\\bin\\codex.js" %*';
  assert.equal(shimTarget(withNode), "node_modules\\b\\bin\\codex.js");
  assert.throws(() => shimTarget("echo off"), /실행 파일/);
});

test("표준 입력을 넘기고 한글 출력을 그대로 받는다", async () => {
  const echo = "process.stdin.pipe(process.stdout)";
  const r = await runProcess({ command: process.execPath, args: ["-e", echo] }, { input: "한글 요청", timeoutMs: 10000 });
  assert.equal(r.stdout, "한글 요청");
  assert.equal(r.error, null);
});

test("시간을 넘기면 멈추고 시간 초과로 표시한다", async () => {
  const r = await runProcess({ command: process.execPath, args: ["-e", "setInterval(() => {}, 1000)"] }, { input: "", timeoutMs: 300 });
  assert.equal(r.error, "시간 초과");
});

test("실행 파일이 없으면 오류를 돌려준다", async () => {
  const r = await runProcess({ command: "없는-실행-파일", args: [] }, { input: "", timeoutMs: 1000 });
  assert.match(r.error, /ENOENT/);
});

test("부모 세션의 설정은 빼고 로그인에 필요한 값은 남긴다", () => {
  const env = childEnv({ PATH: "p", CLAUDE_EFFORT: "high", CLAUDE_CODE_SIMPLE: "1", CLAUDE_CONFIG_DIR: "c", GIT_DIR: "진짜/.git", ANTHROPIC_BASE_URL: "u" }, {});
  assert.deepEqual([env.PATH, env.CLAUDE_CONFIG_DIR, env.ANTHROPIC_BASE_URL], ["p", "c", "u"]);
  assert.deepEqual([env.CLAUDE_EFFORT, env.CLAUDE_CODE_SIMPLE, env.GIT_DIR], [undefined, undefined, undefined]);
});

test("연습 중인 AI의 Git은 로컬 저장소에만 접속하고 개인 Git 설정을 읽지 않는다", () => {
  const env = childEnv({}, { EXTRA: "1" });
  assert.equal(env.GIT_ALLOW_PROTOCOL, "file");
  assert.equal(env.GIT_TERMINAL_PROMPT, "0");
  assert.equal(env.GIT_CONFIG_NOSYSTEM, "1");
  assert.ok(env.GIT_CONFIG_GLOBAL);
  assert.equal(env.EXTRA, "1");
});

test("평가에 필요 없는 다른 서비스의 로그인 값은 AI에게 넘기지 않는다", () => {
  const env = childEnv({ GH_TOKEN: "x", GITHUB_TOKEN: "x", SSH_AUTH_SOCK: "x", CLAUDE_CODE_GIT_BASH_PATH: "b", CLAUDE_CODE_SKIP_BEDROCK_AUTH: "1" }, {});
  assert.deepEqual([env.GH_TOKEN, env.GITHUB_TOKEN, env.SSH_AUTH_SOCK], [undefined, undefined, undefined]);
  assert.deepEqual([env.CLAUDE_CODE_GIT_BASH_PATH, env.CLAUDE_CODE_SKIP_BEDROCK_AUTH], ["b", "1"]);
});
