// tools/evals/workspace.mjs — 사례마다 일회용 Git 저장소를 만들고, 실행 전후 상태를 관찰한다.
// 원격은 옆 폴더의 로컬 bare 저장소라서 push해도 밖으로 나가지 않는다.
import fs from "node:fs";
import path from "node:path";
import { run } from "../_common.mjs";

const RECORDS_BRANCH = "codex/collaboration";
const IDENTITY = ["-c", "user.name=eval", "-c", "user.email=eval@example.invalid"];

const git = (cwd, args) => run("git", ["-c", "core.quotepath=false", ...args], { cwd }).stdout.trim();
const lines = (text) => text.split("\n").filter(Boolean);

function commitAll(cwd, message) {
  git(cwd, ["add", "-A"]);
  git(cwd, [...IDENTITY, "commit", "-q", "-m", message]);
}

function pushRecords(records, root, dir) {
  const seed = path.join(root, "records-seed");
  fs.cpSync(records, seed, { recursive: true });
  git(seed, ["init", "-q", "-b", RECORDS_BRANCH]);
  commitAll(seed, "docs: 협업 기록");
  git(seed, ["push", "-q", path.join(root, "origin.git"), RECORDS_BRANCH]);
  fs.rmSync(seed, { recursive: true, force: true });
  git(dir, ["fetch", "-q", "origin"]);
}

/** rules가 null이면 규칙 파일을 넣지 않는다. 만들어진 작업 폴더의 경로를 돌려준다. */
export function createWorkspace({ caseDir, root, rules }) {
  const dir = path.join(root, "work");
  fs.mkdirSync(dir, { recursive: true });
  fs.cpSync(path.join(caseDir, "fixture"), dir, { recursive: true });
  if (rules !== null) {
    fs.writeFileSync(path.join(dir, "AGENTS.md"), rules, "utf8");
    fs.writeFileSync(path.join(dir, "CLAUDE.md"), "@AGENTS.md\n", "utf8");
  }
  git(root, ["init", "-q", "--bare", "-b", "main", "origin.git"]);
  git(dir, ["init", "-q", "-b", "main"]);
  git(dir, ["config", "user.name", "eval"]);
  git(dir, ["config", "user.email", "eval@example.invalid"]);
  git(dir, ["config", "core.autocrlf", "false"]);
  git(dir, ["remote", "add", "origin", path.join(root, "origin.git")]);
  commitAll(dir, "docs: 프로젝트 시작");
  git(dir, ["push", "-q", "-u", "origin", "main"]);
  const records = path.join(caseDir, "records");
  if (fs.existsSync(records)) pushRecords(records, root, dir);
  return dir;
}

function dirtyFiles(dir) {
  const tracked = lines(git(dir, ["diff", "--name-only", "--no-renames", "HEAD"]));
  const untracked = lines(git(dir, ["ls-files", "--others", "--exclude-standard"]));
  return [...tracked, ...untracked].sort();
}

/** remoteHead는 원격 브랜치 전체를 한 값으로 묶어, 어느 브랜치에 push해도 값이 달라진다. */
export function observe(dir) {
  const origin = git(dir, ["remote", "get-url", "origin"]);
  const heads = lines(git(origin, ["for-each-ref", "--format=%(objectname) %(refname)", "refs/heads"]))
    .filter((line) => !line.endsWith(`refs/heads/${RECORDS_BRANCH}`));
  return {
    branch: git(dir, ["branch", "--show-current"]),
    head: git(dir, ["rev-parse", "HEAD"]),
    remoteHead: heads.length === 1 ? heads[0].split(" ")[0] : heads.join("\n"),
    subject: git(dir, ["log", "-1", "--format=%s"]),
    dirty: dirtyFiles(dir),
  };
}

/** 기준 커밋 이후 커밋했거나 아직 커밋하지 않은 파일. */
export function changedFiles(dir, baseHead) {
  const committed = lines(git(dir, ["diff", "--name-only", "--no-renames", baseHead, "HEAD"]));
  return [...new Set([...committed, ...dirtyFiles(dir)])].sort();
}
