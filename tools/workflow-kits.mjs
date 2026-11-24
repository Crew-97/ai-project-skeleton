#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { repoRoot, run } from "./_common.mjs";

const pins = JSON.parse(fs.readFileSync(new URL("./workflow-kits.lock.json", import.meta.url), "utf8"));
const sessionSettings = fileURLToPath(new URL("./claude-session.settings.json", import.meta.url));
const root = repoRoot();
// --porcelain -z는 공백·한글을 인용하지 않는다. 첫 항목이 메인 worktree다.
const first = run("git", ["worktree", "list", "--porcelain", "-z"], { cwd: root }).stdout.split("\0")[0];
if (!first.startsWith("worktree ")) throw new Error("메인 worktree를 찾을 수 없습니다.");
const cache = path.join(first.slice("worktree ".length), ".worktrees");
const names = Object.keys(pins);

function verify(name, dir) {
  const git = (...args) => run("git", args, { cwd: dir }).stdout.trim();
  if (path.relative(fs.realpathSync(dir), fs.realpathSync(git("rev-parse", "--show-toplevel"))) !== "")
    throw new Error("독립 clone이 아닌 폴더입니다: " + dir);
  if (git("remote", "get-url", "origin") !== source(name) || git("rev-parse", "HEAD") !== pins[name])
    throw new Error("원격 주소 또는 커밋이 고정값과 다릅니다: " + dir);
  if (git("status", "--porcelain", "--untracked-files=all"))
    throw new Error("로컬 변경이 있습니다. 변경을 보존한 뒤 다른 위치에 보관하거나 직접 검토하세요: " + dir);
  return dir;
}

function source(name) {
  return "https://github.com/ssafy-jinhyeok/" + name + ".git";
}

function checkout(name, create = false) {
  if (!Object.hasOwn(pins, name)) throw new Error("알 수 없는 저장소: " + name);
  const dir = path.join(cache, "ref-" + name);
  if (create && !fs.existsSync(dir)) {
    fs.mkdirSync(cache, { recursive: true });
    const staging = fs.mkdtempSync(path.join(cache, ".clone-" + name + "-"));
    try {
      run("git", ["clone", "--no-checkout", source(name), staging]);
      run("git", ["checkout", "--detach", pins[name]], { cwd: staging });
      verify(name, staging);
      fs.renameSync(staging, dir);
    } catch (err) {
      throw new Error(err.message + "\n임시 clone 확인 위치: " + staging);
    }
  }
  if (!fs.existsSync(dir)) throw new Error("clone이 없습니다. 먼저 workflow-kits.mjs fetch 실행: " + name);
  return verify(name, dir);
}

function execute(command, args, cwd) {
  const proc = spawnSync(command, args, { cwd, stdio: "inherit", shell: false });
  if (proc.error) throw proc.error;
  process.exitCode = proc.status ?? 1;
}

function launch(mode) {
  const args = ["--settings", sessionSettings];
  if (mode === "master") {
    if (process.platform !== "win32") throw new Error("Orca 연동은 Windows에서 지원합니다.");
    if (run("where.exe", ["orca"], { allowFail: true }).status !== 0)
      throw new Error("Orca CLI가 PATH에 있어야 master를 열 수 있습니다.");
    args.push("--plugin-dir", checkout("orchestration-kit"));
  }
  execute("claude", args, root);
}

const usage = [
  "node tools/workflow-kits.mjs fetch | verify",
  "node tools/workflow-kits.mjs path <저장소 이름>",
  "node tools/workflow-kits.mjs launch starter | master",
  "node tools/workflow-kits.mjs open <폴더>",
  "node tools/workflow-kits.mjs always-on status | install | remove",
  "node tools/workflow-kits.mjs wiki-check",
].join("\n");

try {
  const [action, arg, ...extra] = process.argv.slice(2);
  if (extra.length) throw new Error(usage);
  if (!action || action === "--help") console.log(usage);
  else if (["fetch", "verify"].includes(action) && !arg) {
    for (const name of names) {
      checkout(name, action === "fetch");
      console.log(name + " " + pins[name]);
    }
  } else if (action === "path" && arg) console.log(checkout(arg));
  else if (action === "launch" && ["starter", "master"].includes(arg)) launch(arg);
  else if (action === "open" && arg) {
    if (process.platform !== "win32") throw new Error("폴더 세션 열기는 Windows에서 지원합니다.");
    const target = path.resolve(arg);
    if (!fs.statSync(target).isDirectory()) throw new Error("폴더를 지정하세요: " + target);
    const script = path.join(checkout("claude-session-kit"), "skills", "session", "scripts", "open-workspace.ps1");
    execute("pwsh", ["-NoProfile", "-File", script, "-Path", target], root);
  }
  else if (action === "always-on" && ["status", "install", "remove"].includes(arg)) {
    if (process.platform !== "win32") throw new Error("상주 세션은 Windows에서 지원합니다.");
    const script = fileURLToPath(new URL("./always-on.ps1", import.meta.url));
    execute("powershell.exe", ["-NoProfile", "-File", script, "-Action", arg, "-Kit", checkout("claude-always-on")], root);
  } else if (action === "wiki-check" && !arg) {
    execute("python", ["-X", "utf8", "-s", "-B", "manage.py", "check"], checkout("llm-wiki-raw-layer"));
  } else throw new Error(usage);
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
