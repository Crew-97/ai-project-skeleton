#!/usr/bin/env node
// tools/init-project.mjs — 템플릿에서 만든 새 저장소를 초기화한다.
//   플레이스홀더 치환 → template/records/를 orphan 기록 브랜치의 첫 커밋으로 변환 → template/ 삭제 → 체크리스트 출력
//
//   node tools/init-project.mjs [--name X] [--purpose "…"] [--org ORG] [--repo REPO]
//                               [--codex-prefix codex/] [--claude-prefix claude/]
//                               [--yes] [--dry-run] [--commit] [--push] [--skip-records]
import fs from "node:fs";
import path from "node:path";
import { ask, parseArgs, repoRoot, replaceTokens, run, today, walk } from "./_common.mjs";

const ROOT = repoRoot();
const TEMPLATE_DIR = path.join(ROOT, "template");
const RECORDS_SRC = path.join(TEMPLATE_DIR, "records");
const RECORDS_BRANCH = "codex/collaboration";
const WORKTREE_REL = path.join(".worktrees", "collaboration");
const WORKTREE = path.join(ROOT, WORKTREE_REL);
const SKIP_DIRS = [".git", "node_modules", ".claude", ".agents", "tools", ".worktrees", "template", path.join(ROOT, "skill-library", "sources")];
const TEXT_EXT = new Set([".md", ".json", ".txt", ".yml", ".yaml", ".toml", ".html", ".css", ".js", ".mjs", ".cjs", ".ts"]);
const RENAME = { _gitignore: ".gitignore", _gitattributes: ".gitattributes" };
const TOKEN_RE = /\{\{[A-Z_]+\}\}/g;
// 템플릿 저장소 자신을 알아보는 표지. Use this template로 만든 저장소는 이력이 새로 시작하므로 이 첫 커밋(v0.1.0)이 없다.
// 이름 검사는 첫 커밋이 잘려 보이지 않는 얕은 clone에서만 쓴다. 템플릿과 같은 이름으로 만든 새 저장소를 막지 않기 위해서다.
const TEMPLATE_REPO_NAME = "ai-project-skeleton";
const TEMPLATE_ROOT_COMMIT = "db276f01db8fa4a6ea364fbc819f99de11857efa";

const git = (args, opts = {}) => run("git", args, { cwd: ROOT, ...opts });
const isText = (f) => TEXT_EXT.has(path.extname(f)) || [".gitignore", ".gitattributes"].includes(path.basename(f));

function atLeast(ver, min) {
  const v = ver.split(".").map(Number), m = min.split(".").map(Number);
  for (let i = 0; i < m.length; i++) { if ((v[i] || 0) > m[i]) return true; if ((v[i] || 0) < m[i]) return false; }
  return true;
}

function skeletonVersion() {
  const f = path.join(ROOT, "CHANGELOG.md");
  const m = fs.existsSync(f) ? fs.readFileSync(f, "utf8").match(/^## \[(\d+\.\d+\.\d+)\]/m) : null;
  return m ? m[1] : "0.0.0";
}

function remoteInfo() {
  const r = git(["remote", "get-url", "origin"], { allowFail: true });
  const m = r.status === 0 ? r.stdout.trim().match(/[:/]([^/:]+)\/([^/]+?)(?:\.git)?$/) : null;
  return m ? { org: m[1], repo: m[2] } : { org: "", repo: path.basename(ROOT) };
}

/** 템플릿 저장소 자신(또는 그 clone·fork)이면 판단 근거를 돌려주고, 아니면 null을 돌려준다. */
function templateRepoReason() {
  const roots = git(["rev-list", "--max-parents=0", "HEAD"], { allowFail: true }).stdout.split(/\s+/);
  if (roots.includes(TEMPLATE_ROOT_COMMIT)) return `템플릿의 첫 커밋 ${TEMPLATE_ROOT_COMMIT.slice(0, 7)}이 이력에 있다`;
  const shallow = git(["rev-parse", "--is-shallow-repository"], { allowFail: true }).stdout.trim() === "true";
  const origin = git(["remote", "get-url", "origin"], { allowFail: true });
  if (shallow && origin.status === 0 && remoteInfo().repo.toLowerCase() === TEMPLATE_REPO_NAME) return `얕은 clone이고 origin 저장소 이름이 ${TEMPLATE_REPO_NAME}이다`;
  return null;
}

function preflight(a) {
  if (a.push && !a.commit) throw new Error("--push는 --commit과 함께 쓴다.");
  const templateReason = templateRepoReason();
  if (templateReason && !a["dry-run"]) {
    throw new Error(`템플릿 저장소 자체에서는 초기화하지 않는다(${templateReason}). 여기서 실행하면 템플릿이 일반 프로젝트로 바뀐다. `
      + "새 프로젝트는 GitHub의 Use this template로 만든 저장소에서 실행한다. 미리보기는 --dry-run으로 할 수 있다.");
  }
  if (templateReason) console.log(`알림: 템플릿 저장소 자체다(${templateReason}). --dry-run이라 미리보기만 한다.`);
  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]).stdout.trim();
  if (branch !== "main") throw new Error(`main 브랜치에서 실행한다(현재 ${branch}).`);
  if (git(["status", "--porcelain"]).stdout.trim()) throw new Error("작업 트리에 커밋되지 않은 변경이 있다. 먼저 정리한다.");
  if (!fs.existsSync(RECORDS_SRC)) throw new Error("template/records/가 없다. 이미 초기화된 저장소다.");
  if (!a["skip-records"]) {
    if (git(["show-ref", "--verify", "--quiet", `refs/heads/${RECORDS_BRANCH}`], { allowFail: true }).status === 0)
      throw new Error(`로컬에 ${RECORDS_BRANCH} 브랜치가 이미 있다.`);
    const remote = git(["ls-remote", "--heads", "origin", RECORDS_BRANCH], { allowFail: true });
    if (remote.status !== 0) console.log(`경고: origin을 조회하지 못해 원격 ${RECORDS_BRANCH} 존재 여부는 확인하지 않았다.`);
    else if (remote.stdout.trim()) throw new Error(`원격에 ${RECORDS_BRANCH} 브랜치가 이미 있다.`);
    if (fs.existsSync(WORKTREE)) throw new Error(`${WORKTREE_REL} 폴더가 이미 있다.`);
  }
  const node = process.versions.node;
  if (!atLeast(node, "20.0.0")) throw new Error(`Node 20 이상이 필요하다(현재 ${node}).`);
  const gv = (git(["--version"]).stdout.match(/(\d+\.\d+\.\d+)/) || [])[1] || "0.0.0";
  if (!atLeast(gv, "2.42.0")) throw new Error(`git 2.42 이상이 필요하다(현재 ${gv}). worktree --orphan을 쓴다.`);
}

async function collectValues(a) {
  const ri = remoteInfo();
  const pick = async (key, question, def) => {
    const v = a[key];
    if (typeof v === "string") return v;
    return a.yes ? def : ask(question, def);
  };
  const repo = await pick("repo", "GitHub 저장소 이름", ri.repo);
  const values = {
    PROJECT_NAME: await pick("name", "프로젝트 이름", repo),
    PROJECT_PURPOSE: await pick("purpose", "프로젝트 목적(한 줄)", "미정"),
    GITHUB_ORG: await pick("org", "GitHub 소유자(조직 또는 계정)", ri.org),
    GITHUB_REPO: repo,
    AI_PREFIX_CODEX: await pick("codex-prefix", "Codex 작업 브랜치 접두사", "codex/"),
    AI_PREFIX_CLAUDE: await pick("claude-prefix", "Claude 작업 브랜치 접두사", "claude/"),
    DATE: today(),
    SKELETON_VERSION: skeletonVersion(),
  };
  if (!values.GITHUB_ORG) throw new Error("GitHub 소유자를 알 수 없다. origin 원격을 추가하거나 --org를 지정한다.");
  return values;
}

/** main 트리의 텍스트 파일에서 플레이스홀더를 치환하고 README의 템플릿 안내 블록을 지운다. */
function transform(f, text, values) {
  let out = replaceTokens(text, values);
  if (path.basename(f) === "README.md" && path.dirname(f) === ROOT) {
    out = out.replace(/<!-- template:start -->[\s\S]*?<!-- template:end -->\r?\n?/g, "");
  }
  return out;
}

function replacePlaceholders(values, dryRun) {
  const changed = [];
  for (const f of walk(ROOT, { skip: SKIP_DIRS })) {
    if (!isText(f)) continue;
    const before = fs.readFileSync(f, "utf8");
    const after = transform(f, before, values);
    if (after !== before) {
      changed.push(path.relative(ROOT, f));
      if (!dryRun) fs.writeFileSync(f, after, "utf8");
    }
  }
  const leftover = [];
  for (const f of walk(ROOT, { skip: SKIP_DIRS })) {
    if (!isText(f)) continue;
    const text = dryRun ? transform(f, fs.readFileSync(f, "utf8"), values) : fs.readFileSync(f, "utf8");
    const hits = text.match(TOKEN_RE);
    if (hits) leftover.push(`${path.relative(ROOT, f)}: ${[...new Set(hits)].join(" ")}`);
  }
  if (leftover.length) throw new Error("치환되지 않은 플레이스홀더가 남았다:\n  " + leftover.join("\n  "));
  return changed;
}

/** template/records/를 orphan 브랜치의 첫 커밋으로 만든다. worktree는 첫 진행상황 편집을 위해 남겨 둔다. */
function materializeRecords(values, dryRun) {
  const files = walk(RECORDS_SRC);
  if (dryRun) { console.log(`[dry-run] ${RECORDS_BRANCH} 브랜치에 넣을 파일 ${files.length}개`); return; }
  git(["worktree", "add", "--orphan", "-b", RECORDS_BRANCH, WORKTREE_REL]);
  for (const f of files) {
    const relParts = path.relative(RECORDS_SRC, f).split(path.sep).map((p) => replaceTokens(RENAME[p] || p, values));
    const dest = path.join(WORKTREE, ...relParts);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (isText(f)) fs.writeFileSync(dest, replaceTokens(fs.readFileSync(f, "utf8"), values), "utf8");
    else fs.copyFileSync(f, dest);
  }
  const leftover = walk(WORKTREE, { skip: [".git"] }).filter((f) => isText(f) && TOKEN_RE.test(fs.readFileSync(f, "utf8")));
  if (leftover.length) throw new Error("기록 파일에 치환되지 않은 자리표시자가 남았다:\n  " + leftover.map((f) => path.relative(ROOT, f)).join("\n  "));
  run("git", ["add", "-A"], { cwd: WORKTREE });
  run("git", ["commit", "-q", "-m", "docs: 협업 기록 브랜치 생성\n\n템플릿의 template/records/를 치환해 첫 기록을 만들었다."], { cwd: WORKTREE });
}

function cleanupMain(values, a) {
  if (a["dry-run"]) { console.log("[dry-run] template/ 삭제와 커밋은 생략"); return; }
  const tracked = git(["ls-files", "--error-unmatch", "template"], { allowFail: true }).status === 0;
  if (tracked) git(["rm", "-r", "-q", "template"]); else fs.rmSync(TEMPLATE_DIR, { recursive: true, force: true });
  git(["add", "-A"]);
  if (a.commit) {
    git(["commit", "-q", "-m", `chore: 템플릿 초기화(${values.PROJECT_NAME})\n\n플레이스홀더를 치환하고 template/를 제거했다. 기록 브랜치는 ${RECORDS_BRANCH}다.`]);
  }
}

function pushIfAsked(a) {
  if (!a.push || a["dry-run"]) return;
  git(["push", "-u", "origin", "main"]);
  if (!a["skip-records"]) run("git", ["push", "-u", "origin", RECORDS_BRANCH], { cwd: WORKTREE });
}

function printChecklist(values, a) {
  const lines = [
    "",
    `${a["dry-run"] ? "[dry-run] 실제로 바꾼 것은 없다. 예정 결과: " : "초기화 완료: "}${values.PROJECT_NAME} (템플릿 v${values.SKELETON_VERSION}, ${values.DATE})`,
    "",
    "다음 확인:",
    a.commit ? "  1. 커밋됨: main의 치환 결과" : "  1. git diff --staged로 치환 결과를 확인하고 커밋: git commit -m \"chore: 템플릿 초기화\"",
    a["skip-records"] ? "  2. 기록 브랜치 생략됨" : `  2. 기록 브랜치 ${RECORDS_BRANCH}가 ${WORKTREE_REL}에 열려 있다. 진행상황을 채운 뒤 push하고 worktree를 정리한다.`,
    a.push ? "  3. push 완료" : `  3. push: git push -u origin main && git -C "${WORKTREE_REL}" push -u origin ${RECORDS_BRANCH}`,
    "  4. GitHub 설정: 기본 브랜치 main, Squash merge만 허용, 병합 후 브랜치 자동 삭제",
    "  5. 첫 세션 점검: Claude Code에서 / 목록, Codex에서 $ 목록, node tools/skills-sync.mjs verify",
    "  6. PowerShell 5.1에서 한글이 깨지면: [Console]::OutputEncoding=[Text.Encoding]::UTF8",
    "  상세: docs/하네스/템플릿사용법.md",
  ];
  console.log(lines.join("\n"));
}

const a = parseArgs(process.argv.slice(2));
let started = false;
try {
  preflight(a);
  started = true;
  const values = await collectValues(a);
  const changed = replacePlaceholders(values, !!a["dry-run"]);
  console.log(`${a["dry-run"] ? "[dry-run] " : ""}치환 파일 ${changed.length}개: ${changed.join(", ")}`);
  if (!a["skip-records"]) materializeRecords(values, !!a["dry-run"]);
  cleanupMain(values, a);
  pushIfAsked(a);
  printChecklist(values, a);
} catch (err) {
  console.error("오류: " + err.message);
  if (started && !a["dry-run"]) console.error(`복구: git restore --staged . && git restore . ; 기록 브랜치가 생겼다면 git worktree remove --force ${WORKTREE_REL} && git branch -D ${RECORDS_BRANCH}`);
  process.exit(1);
}
