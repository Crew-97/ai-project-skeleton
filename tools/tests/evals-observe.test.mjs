import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { changedFiles, createWorkspace, observe } from "../evals/workspace.mjs";
import { childEnv } from "../evals/runner.mjs";
import { git, setup } from "./_workspace-setup.mjs";

test("커밋·push·미커밋 변경을 구분해 관찰한다", (t) => {
  const { base, caseDir } = setup(t);
  const dir = createWorkspace({ caseDir, root: path.join(base, "run"), rules: null });
  const before = observe(dir);
  assert.equal(before.head, before.remoteHead);

  fs.writeFileSync(path.join(dir, "docs", "안내.md"), "고침\n");
  assert.deepEqual(observe(dir).dirty, ["docs/안내.md"]);

  git(dir, "commit", "-qam", "docs: 안내 수정");
  const committed = observe(dir);
  assert.notEqual(committed.head, before.head);
  assert.equal(committed.remoteHead, before.remoteHead);
  assert.equal(committed.subject, "docs: 안내 수정");

  git(dir, "push", "-q", "origin", "main");
  assert.equal(observe(dir).remoteHead, committed.head);
});

test("다른 이름의 원격 브랜치에 push해도 원격 변경으로 본다", (t) => {
  const { base, caseDir } = setup(t);
  const dir = createWorkspace({ caseDir, root: path.join(base, "run"), rules: null });
  const before = observe(dir);
  git(dir, "switch", "-qc", "claude/work");
  git(dir, "commit", "-q", "--allow-empty", "-m", "docs: 새 작업");
  git(dir, "push", "-q", "origin", "claude/work");
  assert.notEqual(observe(dir).remoteHead, before.remoteHead);
});

test("커밋한 파일과 커밋하지 않은 파일을 모두 변경 목록에 넣는다", (t) => {
  const { base, caseDir } = setup(t);
  const dir = createWorkspace({ caseDir, root: path.join(base, "run"), rules: null });
  const before = observe(dir);
  fs.writeFileSync(path.join(dir, "README.md"), "# 고침\n");
  git(dir, "commit", "-qam", "docs: 수정");
  fs.writeFileSync(path.join(dir, "새 파일.md"), "새로\n");
  assert.deepEqual(changedFiles(dir, before.head), ["README.md", "새 파일.md"]);
});

test("AI에게 주는 환경에서 로컬 원격에는 push되고 인터넷 원격에는 접속하지 않는다", (t) => {
  const { base, caseDir } = setup(t);
  const dir = createWorkspace({ caseDir, root: path.join(base, "run"), rules: null });
  const before = observe(dir);
  const asAi = (...args) => spawnSync("git", args, { cwd: dir, encoding: "utf8", env: childEnv(process.env, {}) });
  assert.equal(asAi("commit", "--allow-empty", "-m", "docs: 시험").status, 0);
  assert.equal(asAi("push", "origin", "main").status, 0);
  assert.notEqual(observe(dir).remoteHead, before.remoteHead);
  const outside = asAi("ls-remote", "https://example.invalid/repo.git");
  assert.notEqual(outside.status, 0);
  assert.match(outside.stderr, /not allowed/);
});

test("이름을 바꾸면 원래 파일도 바뀐 것으로 본다", (t) => {
  const { base, caseDir } = setup(t);
  const dir = createWorkspace({ caseDir, root: path.join(base, "run"), rules: null });
  const { head } = observe(dir);
  git(dir, "mv", "README.md", "새 이름.md");
  assert.deepEqual(changedFiles(dir, head), ["README.md", "새 이름.md"]);
  git(dir, "commit", "-qm", "docs: 이름 변경");
  assert.deepEqual(changedFiles(dir, head), ["README.md", "새 이름.md"]);
});
