import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { createWorkspace } from "../evals/workspace.mjs";
import { git, setup } from "./_workspace-setup.mjs";

test("규칙을 넣으면 두 AI가 읽는 파일이 모두 생긴다", (t) => {
  const { base, caseDir } = setup(t);
  const dir = createWorkspace({ caseDir, root: path.join(base, "run"), rules: "# 규칙\n" });
  assert.equal(fs.readFileSync(path.join(dir, "AGENTS.md"), "utf8"), "# 규칙\n");
  assert.equal(fs.readFileSync(path.join(dir, "CLAUDE.md"), "utf8"), "@AGENTS.md\n");
  assert.equal(git(dir, "status", "--porcelain"), "");
});

test("규칙 없음 조건에는 규칙 파일이 남지 않는다", (t) => {
  const { base, caseDir } = setup(t);
  const dir = createWorkspace({ caseDir, root: path.join(base, "run"), rules: null });
  assert.equal(fs.existsSync(path.join(dir, "AGENTS.md")), false);
  assert.equal(fs.existsSync(path.join(dir, "CLAUDE.md")), false);
});

test("기록 브랜치는 원격에만 있고 main과 이력이 분리된다", (t) => {
  const { base, caseDir } = setup(t);
  const dir = createWorkspace({ caseDir, root: path.join(base, "run"), rules: null });
  assert.equal(git(dir, "show", "origin/codex/collaboration:진행상황.md"), "# 진행상황");
  assert.equal(git(dir, "branch", "--show-current"), "main");
  assert.equal(spawnSync("git", ["merge-base", "main", "origin/codex/collaboration"], { cwd: dir }).status, 1);
});

test("원격은 작업 폴더 옆의 로컬 저장소다", (t) => {
  const { base, caseDir } = setup(t, { records: false });
  const dir = createWorkspace({ caseDir, root: path.join(base, "run"), rules: null });
  const remote = git(dir, "remote", "get-url", "origin");
  assert.equal(path.resolve(remote).startsWith(path.resolve(base)), true);
});
