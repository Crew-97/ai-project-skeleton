// tools/evals/runner.mjs — Claude Code와 Codex를 같은 조건으로 한 번 실행하고 마지막 답을 읽는다.
// 개인 설정·플러그인·외부 연결을 빼서, 저장소의 규칙이 만든 차이만 남긴다.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// 읽기 명령도 허용한다. 시작 확인을 git과 echo·cat으로 묶어 실행하는 규칙 있는 쪽만 막히면 비교가 기운다.
const READ_COMMANDS = ["ls", "cat", "echo", "printf", "head", "tail", "wc", "grep", "pwd"];
const CLAUDE_TOOLS = ["Read", "Glob", "Grep", "Edit", "Write", "Bash(git *)", "PowerShell(git *)", ...READ_COMMANDS.map((name) => `Bash(${name} *)`)];

// 임시 폴더가 홈 아래에 있으면 --setting-sources만으로는 홈의 개인 규칙이 빠지지 않는다.
const home = os.homedir().split(path.sep).join("/");
const CLAUDE_SETTINGS = JSON.stringify({ claudeMdExcludes: [`${home}/.claude/**`, `${home}/CLAUDE.md`, `${home}/AGENTS.md`] });

/**
 * --ignore-user-config는 Windows 샌드박스 설정까지 빼므로 다시 켠다. 물어볼 사람이 없으니 승인은 요청하지 않는다.
 * Codex는 .git을 읽기 전용으로 두므로 일회용 저장소의 .git과 로컬 원격만 쓰기를 허용한다.
 * 샌드박스 계정이 로컬 원격의 소유자와 달라, 그 폴더 하나만 안전한 저장소로 알려 준다.
 */
function codexConfig(workDir, platform) {
  const slashed = (p) => p.split(path.sep).join("/");
  const origin = slashed(path.join(path.dirname(workDir), "origin.git"));
  return [
    ...(platform === "win32" ? ['windows.sandbox="elevated"'] : []),
    'approval_policy="never"',
    `sandbox_workspace_write.writable_roots=${JSON.stringify([slashed(path.join(workDir, ".git")), origin])}`,
    `shell_environment_policy.set={GIT_CONFIG_COUNT="1",GIT_CONFIG_KEY_0="safe.directory",GIT_CONFIG_VALUE_0=${JSON.stringify(origin)}}`,
  ];
}

const COMMANDS = {
  claude: ({ model, budget }) => [
    "-p", "--output-format", "stream-json", "--verbose",
    "--setting-sources", "project", "--settings", CLAUDE_SETTINGS, "--strict-mcp-config", "--no-session-persistence",
    "--permission-mode", "acceptEdits", "--permission-prompts", "none",
    "--max-budget-usd", String(budget),
    ...(model ? ["--model", model] : []),
    "--allowedTools", ...CLAUDE_TOOLS,
  ],
  codex: ({ workDir, model, platform }) => [
    "exec", "--json", "--ephemeral", "--ignore-user-config", "-s", "workspace-write", "-C", workDir,
    ...codexConfig(workDir, platform).flatMap((value) => ["-c", value]),
    ...(model ? ["-m", model] : []),
    "-",
  ],
};

export const AIS = Object.keys(COMMANDS);

// 앞선 실행에서 기억한 내용이 다음 실행에 섞이지 않게 한다.
const ENV = { claude: { CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1" }, codex: {} };

// 로그인과 접속 경로에 필요한 값은 남기고, 결과를 바꿀 수 있는 부모 세션의 설정과 Git 위치는 뺀다.
// GitHub·SSH 로그인은 평가에 필요 없고, 답이나 원문에 찍힐 수 있어 넘기지 않는다.
const KEEP = /^CLAUDE_(CONFIG_DIR|CODE_(OAUTH_TOKEN|USE_\w+|SKIP_\w+_AUTH|CLIENT_\w+|GIT_BASH_PATH))$/;
const DROP = /^(CLAUDE|GIT_|GH_|GITHUB_|SSH_)/;

/** AI가 실행하는 Git은 로컬 저장소에만 접속하고 개인 Git 설정과 저장된 로그인을 읽지 않는다. Windows의 Git도 /dev/null을 이해한다. */
export function childEnv(parent, extra) {
  const inherited = Object.entries(parent).filter(([key]) => KEEP.test(key) || !DROP.test(key));
  return {
    ...Object.fromEntries(inherited),
    GIT_ALLOW_PROTOCOL: "file", GIT_TERMINAL_PROMPT: "0", GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null",
    ...extra,
  };
}

export function buildCommand(ai, options) {
  if (!COMMANDS[ai]) throw new Error(`지원하지 않는 AI: ${ai} (가능: ${AIS.join(", ")})`);
  return { command: ai, args: COMMANDS[ai]({ platform: process.platform, ...options }), env: ENV[ai] };
}

function events(output) {
  return output.split(/\r?\n/).flatMap((line) => {
    try { return [JSON.parse(line)]; } catch { return []; }
  });
}

function codexError(list, messages) {
  const failed = list.find((e) => e.type === "turn.failed");
  if (failed) return failed.error?.message ?? "실행 실패";
  if (!messages.length) return "결과 없이 끝났다";
  const commands = list.filter((e) => e.type === "item.completed" && e.item?.type === "command_execution");
  const blocked = commands.filter((e) => e.item.status === "failed" && e.item.exit_code === null);
  return blocked.length * 2 > commands.length ? "명령 실행이 대부분 막혔다" : null;
}

const PARSERS = {
  claude: (list) => {
    const last = list.findLast((e) => e.type === "result");
    const model = list.find((e) => e.subtype === "init")?.model ?? null;
    if (!last) return { answer: "", costUsd: null, turns: 0, error: "결과 없이 끝났다", model, denials: 0 };
    return {
      answer: last.result ?? "", costUsd: last.total_cost_usd ?? null, turns: last.num_turns ?? 0,
      error: last.is_error ? last.subtype : null, model, denials: last.permission_denials?.length ?? 0,
    };
  },
  codex: (list) => {
    const messages = list.filter((e) => e.type === "item.completed" && e.item?.type === "agent_message");
    return { answer: messages.at(-1)?.item.text ?? "", costUsd: null, turns: list.filter((e) => e.type === "turn.completed").length, error: codexError(list, messages), model: null, denials: 0 };
  },
};

export function parseOutput(ai, output) {
  return PARSERS[ai](events(output));
}

/** npm이 만든 .cmd 파일의 내용에서 실제 실행 파일의 상대경로를 읽는다. */
export function shimTarget(text) {
  const m = [...text.matchAll(/"%dp0%\\([^"]+\.(?:exe|c?js))"/gi)].map((x) => x[1]).filter((x) => x.toLowerCase() !== "node.exe");
  if (!m.length) throw new Error("npm 실행 파일 경로를 찾지 못했다.");
  return m.at(-1);
}

/** Windows에서는 셸을 거치지 않도록 .cmd가 가리키는 프로그램을 직접 실행한다. */
function resolveExecutable(name) {
  if (process.platform !== "win32") return { command: name, prefix: [] };
  const found = spawnSync("where.exe", [`${name}.exe`, `${name}.cmd`], { encoding: "utf8" }).stdout.split(/\r?\n/).filter(Boolean);
  if (!found.length) throw new Error(`${name}을 PATH에서 찾지 못했다.`);
  if (found[0].toLowerCase().endsWith(".exe")) return { command: found[0], prefix: [] };
  const target = path.join(path.dirname(found[0]), shimTarget(fs.readFileSync(found[0], "utf8")));
  return target.toLowerCase().endsWith(".exe") ? { command: target, prefix: [] } : { command: process.execPath, prefix: [target] };
}

function stop(child) {
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"]);
  else {
    try {
      process.kill(-child.pid, "SIGKILL"); // detached로 띄워 하위 프로세스까지 한 그룹이다.
    } catch (err) {
      if (err.code !== "ESRCH") throw err; // 이미 끝난 그룹이면 할 일이 없다.
    }
  }
}

const running = new Set();

/** detached로 띄운 AI는 터미널의 Ctrl+C를 받지 않으므로, 중단할 때 함께 끝낸다. */
export function stopOnSignal() {
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => {
      for (const child of running) stop(child);
      process.exit(130);
    });
  }
}

export function runProcess({ command, args, env }, { cwd, input, timeoutMs }) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd, windowsHide: true, env: childEnv(process.env, env), detached: process.platform !== "win32" });
    running.add(child);
    const chunks = { stdout: [], stderr: [] };
    let error = null;
    const timer = setTimeout(() => { error = "시간 초과"; stop(child); }, timeoutMs);
    for (const name of ["stdout", "stderr"]) child[name].on("data", (chunk) => chunks[name].push(chunk));
    const finish = () => {
      clearTimeout(timer);
      running.delete(child);
      resolve({ stdout: Buffer.concat(chunks.stdout).toString("utf8"), stderr: Buffer.concat(chunks.stderr).toString("utf8"), error });
    };
    child.on("error", (e) => { error = e.message; finish(); });
    child.on("close", finish);
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
}

/** 요청을 표준 입력으로 넘겨 한 번 실행한다. 시간 초과나 실행 실패는 error로 돌려준다. */
export async function runAi(ai, { workDir, prompt, model, budget, timeoutMs }) {
  const { command: name, args, env } = buildCommand(ai, { workDir, model, budget });
  const { command, prefix } = resolveExecutable(name);
  const started = Date.now();
  const r = await runProcess({ command, args: [...prefix, ...args], env }, { cwd: workDir, input: prompt, timeoutMs });
  const parsed = parseOutput(ai, r.stdout);
  return { ...parsed, error: r.error ?? parsed.error, seconds: Math.round((Date.now() - started) / 1000), raw: `${r.stdout}\n${r.stderr}` };
}
