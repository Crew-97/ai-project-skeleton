#!/usr/bin/env node
// tools/skills-sync.mjs — 프로젝트 스킬의 추가·갱신·점검·검증.
// 설치는 Vercel skills CLI(npx skills)에 맡기고, 이 스크립트는 매니페스트·두 디렉터리 동일성·상류 변경 감지만 다룬다.
//
//   node tools/skills-sync.mjs add <owner/repo> --skill <name> [--purpose ..] [--category ..] [--notes ..] [--license ..]
//   node tools/skills-sync.mjs update [<name>|--all] [--dry-run]
//   node tools/skills-sync.mjs check [--json] [--with-cli]
//   node tools/skills-sync.mjs pin [<name>|--all]
//   node tools/skills-sync.mjs list
//   node tools/skills-sync.mjs verify [--strict]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  githubGet, hashFile, parseArgs, readFrontmatter, readJson, repoRoot, run, runNpx, today, walk, writeJson,
} from "./_common.mjs";

const ROOT = repoRoot();
const MANIFEST = path.join(ROOT, "tools", "skills.manifest.json");
const LOCK = path.join(ROOT, "skills-lock.json");
let CLI = "skills@latest";
const NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SOURCE_RE = /^[\w.-]+\/[\w.-]+$/;

function loadManifest() {
  if (!fs.existsSync(MANIFEST)) throw new Error("tools/skills.manifest.json이 없다.");
  const m = readJson(MANIFEST);
  if (typeof m.cliVersion === "string" && m.cliVersion) CLI = m.cliVersion;
  return m;
}
function saveManifest(m) {
  m.skills.sort((a, b) => a.name.localeCompare(b.name));
  writeJson(MANIFEST, m);
}
function skillDirs(m, name) {
  return m.dirs.map((d) => path.join(ROOT, d, name));
}
function readLock() {
  return fs.existsSync(LOCK) ? readJson(LOCK).skills || {} : {};
}

/** owner/repo 또는 GitHub 저장소 URL을 {owner, repo}로 푼다. */
export function parseSource(source) {
  let m = source.match(/^https?:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/);
  if (!m) m = source.match(/^([\w.-]+)\/([\w.-]+)$/);
  if (!m) throw new Error(`지원하지 않는 출처 형식: ${source} (owner/repo 또는 GitHub 저장소 URL)`);
  return { owner: m[1], repo: m[2] };
}

async function defaultBranch(owner, repo) {
  return (await githubGet(`/repos/${owner}/${repo}`)).data.default_branch;
}

/** 상류 디렉터리 경로. skills-lock.json의 skillPath를 우선 쓰고, 없으면 저장소 트리에서 <name>/SKILL.md를 찾는다. */
async function findUpstreamPath(e) {
  const lock = readLock()[e.name];
  if (lock && lock.skillPath) return path.posix.dirname(lock.skillPath);
  const { data } = await githubGet(`/repos/${e.owner}/${e.repo}/git/trees/${e.ref}?recursive=1`);
  const hits = data.tree
    .filter((t) => t.type === "blob" && (t.path === `${e.name}/SKILL.md` || t.path.endsWith(`/${e.name}/SKILL.md`)))
    .map((t) => t.path.slice(0, -"/SKILL.md".length))
    .sort((a, b) => a.length - b.length);
  if (!hits.length) throw new Error(`${e.owner}/${e.repo}@${e.ref}에서 ${e.name}/SKILL.md를 찾지 못했다.`);
  return hits[0];
}

const treeCache = new Map();
/** 상류 디렉터리의 tree SHA. 내용이 바뀌면 값이 달라진다. 부모 목록을 캐시해 저장소당 호출을 줄인다. */
async function upstreamTreeSha(e) {
  const parent = path.posix.dirname(e.upstreamPath);
  const key = `${e.owner}/${e.repo}@${e.ref}:${parent}`;
  if (!treeCache.has(key)) {
    const p = parent === "." ? "" : parent;
    treeCache.set(key, (await githubGet(`/repos/${e.owner}/${e.repo}/contents/${p}?ref=${e.ref}`)).data);
  }
  const base = path.posix.basename(e.upstreamPath);
  const hit = treeCache.get(key).find((x) => x.name === base && x.type === "dir");
  if (!hit) throw new Error(`${e.owner}/${e.repo}@${e.ref}에 ${e.upstreamPath}가 없다.`);
  return hit.sha;
}

async function stamp(e, { updated = true } = {}) {
  const sha = await upstreamTreeSha(e);
  const changed = sha !== e.treeSha;
  e.treeSha = sha;
  if (changed || !e.pinnedCommit) e.pinnedCommit = (await githubGet(`/repos/${e.owner}/${e.repo}/commits/${e.ref}`)).data.sha;
  e.lastChecked = today();
  if (updated && changed) e.lastUpdated = today();
}

function assertClean(m) {
  const r = run("git", ["status", "--porcelain", "--", ...m.dirs, "skills-lock.json"], { cwd: ROOT });
  if (r.stdout.trim()) throw new Error("스킬 디렉터리에 커밋되지 않은 변경이 있다. 먼저 커밋하거나 되돌린다.\n" + r.stdout);
}

function diffDirs(a, b) {
  const rel = (base, f) => path.relative(base, f).split(path.sep).join("/");
  const fa = new Map(walk(a).map((f) => [rel(a, f), hashFile(f)]));
  const fb = new Map(walk(b).map((f) => [rel(b, f), hashFile(f)]));
  const out = [];
  for (const [k, h] of fa) {
    if (!fb.has(k)) out.push(`${k}: 두 번째 복사본에 없음`);
    else if (fb.get(k) !== h) out.push(`${k}: 내용 다름`);
  }
  for (const k of fb.keys()) if (!fa.has(k)) out.push(`${k}: 첫 번째 복사본에 없음`);
  return out;
}

/** 한쪽만 있으면 복사하고, 양쪽이 다르면 중단한다. */
function mirror(m, name) {
  const [a, b] = skillDirs(m, name);
  const ea = fs.existsSync(a), eb = fs.existsSync(b);
  if (ea && eb) {
    const d = diffDirs(a, b);
    if (d.length) throw new Error(`${name}: 두 복사본이 다르다. 상류를 다시 설치한 뒤 확인한다.\n  ` + d.join("\n  "));
    return;
  }
  if (!ea && !eb) throw new Error(`${name}: 어느 디렉터리에도 설치되지 않았다.`);
  fs.cpSync(ea ? a : b, ea ? b : a, { recursive: true });
}

function installArgs(e) {
  if (!SOURCE_RE.test(e.source)) throw new Error(`출처 형식 오류: ${e.source} (owner/repo)`);
  if (!NAME_RE.test(e.name)) throw new Error(`스킬 이름 규칙 위반: ${e.name} (소문자·숫자·하이픈만)`);
  return ["-y", CLI, "add", e.source, "--skill", e.name, "-a", "claude-code", "-a", "codex", "--copy", "-y"];
}

function pickTargets(m, a, { githubOnly = true } = {}) {
  const pool = githubOnly ? m.skills.filter((x) => x.sourceType === "github") : m.skills;
  const targets = a.all ? pool : pool.filter((x) => x.name === a._[1]);
  if (!targets.length) throw new Error("대상 스킬이 없다. 이름을 지정하거나 --all을 쓴다.");
  return targets;
}

async function cmdAdd(a) {
  const source = a._[1];
  const name = a.skill;
  const str = (v, d = "") => (typeof v === "string" ? v : d);
  if (typeof source !== "string" || typeof name !== "string") throw new Error("사용법: add <owner/repo> --skill <name>");
  if (!NAME_RE.test(name)) throw new Error(`스킬 이름 규칙 위반: ${name} (소문자·숫자·하이픈만)`);
  const m = loadManifest();
  if (m.skills.some((x) => x.name === name)) throw new Error(`${name}은 이미 매니페스트에 있다. update를 쓴다.`);
  assertClean(m);
  const { owner, repo } = parseSource(source);
  const e = {
    name, source: `${owner}/${repo}`, sourceType: "github", owner, repo,
    ref: await defaultBranch(owner, repo), upstreamPath: null, treeSha: null, pinnedCommit: null,
    license: str(a.license, "확인 필요"), category: str(a.category, "process"), purpose: str(a.purpose),
    invoke: { claude: `/${name}`, codex: `$${name}` },
    addedAt: today(), lastChecked: null, lastUpdated: null,
    reviewNotes: str(a.notes), expires: "분기 점검에서 2회 연속 미사용이면 제거",
  };
  console.log(`> npx ${installArgs(e).join(" ")}`);
  runNpx(installArgs(e), ROOT);
  mirror(m, name);
  m.skills.push(e);
  try {
    e.upstreamPath = await findUpstreamPath(e);
    await stamp(e);
  } catch (err) {
    saveManifest(m);
    throw new Error(`${name} 설치는 됐지만 핀 기록에 실패했다: ${err.message}\n  매니페스트는 저장했다. 다시 시도: node tools/skills-sync.mjs pin ${name}`);
  }
  saveManifest(m);
  verifyOne(m, e, true);
  console.log(`추가 완료: ${name} (${e.upstreamPath} @ ${e.treeSha.slice(0, 8)}). docs/하네스/스킬목록.md를 갱신하고 PR로 올린다.`);
}

async function cmdUpdate(a) {
  const m = loadManifest();
  const targets = pickTargets(m, a);
  if (!a["dry-run"]) assertClean(m);
  for (const e of targets) {
    const args = installArgs(e);
    console.log(`> npx ${args.join(" ")}`);
    if (a["dry-run"]) continue;
    runNpx(args, ROOT);
    mirror(m, e.name);
    await stamp(e);
    saveManifest(m);
  }
  if (a["dry-run"]) return;
  const d = run("git", ["diff", "--stat", "--", ...m.dirs, "skills-lock.json", "tools/skills.manifest.json"], { cwd: ROOT });
  console.log(d.stdout.trim() || "상류와 동일. 변경 없음.");
  console.log("변경이 있으면 diff를 검토(프롬프트 톤, 새 외부 호출, 스크립트 추가)한 뒤 verify → PR.");
}

/** 재설치 없이 현재 상류 상태를 핀으로 기록한다. 매니페스트를 처음 만들 때나 수동 설치 뒤에 쓴다. */
async function cmdPin(a) {
  const m = loadManifest();
  for (const e of pickTargets(m, a)) {
    if (!e.upstreamPath) e.upstreamPath = await findUpstreamPath(e);
    await stamp(e, { updated: !e.treeSha });
    console.log(`${e.name.padEnd(28)} ${e.upstreamPath} @ ${e.treeSha.slice(0, 8)} (${e.pinnedCommit.slice(0, 8)})`);
  }
  saveManifest(m);
}

async function cmdCheck(a) {
  const m = loadManifest();
  const rows = [];
  for (const e of m.skills) {
    if (e.sourceType !== "github") { rows.push({ name: e.name, status: "로컬(건너뜀)" }); continue; }
    try {
      const sha = await upstreamTreeSha(e);
      rows.push({ name: e.name, pinned: e.treeSha, upstream: sha, status: sha === e.treeSha ? "동일" : "갱신 가능" });
    } catch (err) {
      rows.push({ name: e.name, pinned: e.treeSha, status: `조회 실패: ${err.message}` });
    }
  }
  if (a.json) console.log(JSON.stringify(rows, null, 2));
  else for (const r of rows) {
    const pin = r.pinned ? r.pinned.slice(0, 8) : "-";
    const up = r.upstream ? r.upstream.slice(0, 8) : "-";
    console.log(`${r.name.padEnd(28)} 핀 ${pin}  상류 ${up}  ${r.status}`);
  }
  if (a["with-cli"]) {
    const r = runNpx(["-y", CLI, "check"], ROOT, true);
    (a.json ? console.error : console.log)("\n[npx skills check]\n" + (r.stdout || r.stderr));
  }
  if (!a.json && rows.some((r) => r.status === "갱신 가능")) console.log("\n갱신: node tools/skills-sync.mjs update <name>");
  if (rows.some((r) => r.status.startsWith("조회 실패"))) process.exitCode = 1;
}

function cmdList() {
  const m = loadManifest();
  for (const e of m.skills) {
    const src = e.sourceType === "github" ? `${e.source}:${e.upstreamPath}` : "local";
    console.log(`${e.name.padEnd(28)} ${(e.category || "").padEnd(9)} ${src}\n${"".padEnd(29)}${e.purpose || ""}`);
  }
}

function verifyOne(m, e, throwOnFail) {
  const problems = [];
  const [a, b] = skillDirs(m, e.name);
  for (const d of [a, b]) {
    if (!fs.existsSync(path.join(d, "SKILL.md"))) problems.push(`${path.relative(ROOT, d).split(path.sep).join("/")}/SKILL.md 없음`);
  }
  if (!problems.length) {
    problems.push(...diffDirs(a, b));
    const fm = readFrontmatter(path.join(a, "SKILL.md"));
    if ((fm.name || e.name) !== e.name) problems.push(`frontmatter name(${fm.name})이 폴더명과 다름`);
    if (!NAME_RE.test(e.name)) problems.push("이름 규칙 위반(소문자·숫자·하이픈)");
  }
  if (throwOnFail && problems.length) throw new Error(`${e.name} 검증 실패:\n  ` + problems.join("\n  "));
  return problems;
}

function cmdVerify(a) {
  const m = loadManifest();
  const lock = readLock();
  const personal = path.join(os.homedir(), ".claude", "skills");
  const warnings = [];
  let failed = 0;
  for (const e of m.skills) {
    const problems = verifyOne(m, e, false);
    if (problems.length) { failed++; console.log(`실패 ${e.name}\n  ` + problems.join("\n  ")); }
    else console.log(`통과 ${e.name}`);
    if (e.sourceType === "github" && !lock[e.name]) warnings.push(`${e.name}: skills-lock.json에 항목 없음`);
    if (e.sourceType === "github" && !e.treeSha) warnings.push(`${e.name}: 핀이 없음(node tools/skills-sync.mjs pin ${e.name})`);
    if (e.sourceType === "github" && e.treeSha) {
      const local = run("git", ["rev-parse", `HEAD:${m.dirs[0]}/${e.name}`], { cwd: ROOT, allowFail: true });
      if (local.status === 0 && local.stdout.trim() !== e.treeSha) warnings.push(`${e.name}: 커밋된 복사본의 tree SHA가 핀과 다르다(내용 수정 또는 실행 비트 차이). 상류와 같아야 하면 update ${e.name}`);
    }
    if (fs.existsSync(path.join(personal, e.name))) warnings.push(`${e.name}: ~/.claude/skills에 같은 이름이 있어 개인 스킬이 우선 적용된다`);
  }
  const known = new Set(m.skills.map((e) => e.name));
  for (const d of m.dirs) {
    const full = path.join(ROOT, d);
    if (!fs.existsSync(full)) continue;
    for (const ent of fs.readdirSync(full, { withFileTypes: true })) {
      if (ent.isDirectory() && !known.has(ent.name)) warnings.push(`${d}/${ent.name}: 매니페스트에 없는 스킬 폴더`);
    }
  }
  for (const w of warnings) console.log(`경고 ${w}`);
  if (failed || (a.strict && warnings.length)) {
    console.log(`\n검증 실패: 실패 ${failed}, 경고 ${warnings.length}`);
    process.exit(1);
  }
  console.log(`\n검증 통과: 스킬 ${m.skills.length}개, 경고 ${warnings.length}`);
}

const args = parseArgs(process.argv.slice(2));
const table = { add: cmdAdd, update: cmdUpdate, check: cmdCheck, pin: cmdPin, list: cmdList, verify: cmdVerify };
const cmd = args._[0];
if (!table[cmd]) {
  console.error("사용법: node tools/skills-sync.mjs <add|update|check|pin|list|verify> …  (상세는 docs/하네스/하네스운영.md)");
  process.exit(2);
}
try {
  await table[cmd](args);
} catch (err) {
  console.error("오류: " + err.message);
  process.exit(1);
}
