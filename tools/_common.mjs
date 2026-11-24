// tools/_common.mjs — skills-sync.mjs와 init-project.mjs가 함께 쓰는 유틸.
// 의존성 없음. Node 20 이상. 경로는 스크립트 위치와 git에서 계산하며 절대경로를 하드코딩하지 않는다.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { fileURLToPath } from "node:url";

const TOOLS_DIR = path.dirname(fileURLToPath(import.meta.url));

/** 저장소 루트. 현재 작업 디렉터리가 아니라 이 스크립트가 들어 있는 저장소를 기준으로 찾는다. */
export function repoRoot() {
  const r = spawnSync("git", ["-C", TOOLS_DIR, "rev-parse", "--show-toplevel"], { encoding: "utf8" });
  if (r.status !== 0) throw new Error("저장소 루트를 찾지 못했다: " + (r.stderr || "").trim());
  return path.resolve(r.stdout.trim());
}

/** 외부 명령 실행. 실패하면 예외(allowFail이면 status만 반환). */
export function run(cmd, args = [], opts = {}) {
  const { cwd = process.cwd(), shell = false, allowFail = false } = opts;
  const r = spawnSync(cmd, args, {
    cwd, shell, encoding: "utf8", env: process.env, maxBuffer: 64 * 1024 * 1024,
  });
  if (r.error) throw r.error;
  if (r.status !== 0 && !allowFail) {
    throw new Error(`${cmd} ${args.join(" ")} 실패 (exit ${r.status})\n${(r.stderr || r.stdout || "").trim()}`);
  }
  return { status: r.status, stdout: r.stdout || "", stderr: r.stderr || "" };
}

/**
 * npx 실행. Windows의 npx는 .cmd 파일이라 shell이 필요하다.
 * 경로를 인수로 넘기지 않고 cwd로만 위치를 정해 공백·한글 경로 문제를 피한다.
 */
export function runNpx(args, cwd, allowFail = false) {
  for (const a of args) {
    if (!/^[\w@./:=-]+$/.test(a)) throw new Error(`npx 인수에 허용되지 않는 문자가 있다: ${a}`);
  }
  // 가능하면 셸 없이 node로 npx-cli.js를 직접 실행한다(따옴표·코드페이지 문제 회피).
  const base = path.dirname(process.execPath);
  const candidates = [
    path.join(base, "node_modules", "npm", "bin", "npx-cli.js"),
    path.join(base, "..", "lib", "node_modules", "npm", "bin", "npx-cli.js"),
  ];
  for (const cli of candidates) {
    if (fs.existsSync(cli)) return run(process.execPath, [cli, ...args], { cwd, allowFail });
  }
  return run(`npx ${args.join(" ")}`, [], { cwd, shell: true, allowFail });
}

/** 디렉터리 아래 모든 파일(정렬). skip에 든 이름의 디렉터리는 건너뛴다. */
export function walk(dir, { skip = [] } = {}) {
  const out = [];
  const stack = [dir];
  while (stack.length) {
    const cur = stack.pop();
    if (!fs.existsSync(cur)) continue;
    for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
      const p = path.join(cur, ent.name);
      if (skip.includes(ent.name) || skip.includes(p)) continue;
      if (ent.isDirectory()) stack.push(p);
      else if (ent.isFile()) out.push(p);
    }
  }
  return out.sort();
}

export function hashFile(file) {
  return createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

/** SKILL.md 같은 마크다운의 YAML frontmatter를 평면 key: value로 읽는다(중첩 값은 문자열 그대로). */
export function readFrontmatter(file) {
  const text = fs.readFileSync(file, "utf8");
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return {};
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kv) fm[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, "");
  }
  return fm;
}

/** {{TOKEN}} 치환. map에 없는 토큰은 그대로 둔다(잔존 검사는 호출 쪽에서). */
export function replaceTokens(text, map) {
  return text.replace(/\{\{([A-Z_]+)\}\}/g, (whole, key) => (key in map ? map[key] : whole));
}

export async function ask(question, def = "") {
  if (!stdin.isTTY) throw new Error(`비대화형 환경에서는 질문할 수 없다. --yes와 플래그로 값을 준다: ${question}`);
  const rl = readline.createInterface({ input: stdin, output: stdout });
  try {
    const a = (await rl.question(def ? `${question} [${def}]: ` : `${question}: `)).trim();
    return a || def;
  } finally {
    rl.close();
  }
}

export function today() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** --key value / --flag / 반복 키 지원. 위치 인수는 _ 배열. */
export function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) { out._.push(a); continue; }
    const key = a.slice(2);
    const next = argv[i + 1];
    let val = true;
    if (next !== undefined && !next.startsWith("--")) { val = next; i++; }
    if (key in out) out[key] = [].concat(out[key], val);
    else out[key] = val;
  }
  return out;
}

let cachedToken;
/** GITHUB_TOKEN → GH_TOKEN → `gh auth token` → 없음(익명, 시간당 60회). */
export function githubToken() {
  if (cachedToken !== undefined) return cachedToken;
  cachedToken = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";
  if (!cachedToken) {
    const r = run("gh auth token", [], { shell: true, allowFail: true });
    if (r.status === 0) cachedToken = r.stdout.trim();
  }
  return cachedToken;
}

export async function githubGet(apiPath) {
  const headers = { accept: "application/vnd.github+json", "user-agent": "ai-project-skeleton-tools" };
  const token = githubToken();
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch("https://api.github.com" + apiPath, { headers, signal: AbortSignal.timeout(20000) });
  const remaining = res.headers.get("x-ratelimit-remaining");
  if (!res.ok) {
    const hint = remaining === "0" ? " (레이트 리밋 소진: GITHUB_TOKEN을 설정하거나 gh auth login)"
      : res.status === 401 ? " (토큰이 만료됐거나 잘못됐다: GITHUB_TOKEN을 지우거나 gh auth login)"
      : res.status === 403 || res.status === 429 ? " (요청 제한: 잠시 후 다시 시도)" : "";
    throw new Error(`GitHub API ${res.status} ${apiPath}${hint}`);
  }
  return { data: await res.json(), remaining };
}

export function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

export function writeJson(file, obj) {
  fs.writeFileSync(file, JSON.stringify(obj, null, 2) + "\n", "utf8");
}
