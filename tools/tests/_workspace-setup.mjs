import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const git = (cwd, ...args) => {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim();
};

export function setup(t, { records = true } = {}) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "평가 작업폴더 "));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const caseDir = path.join(base, "case");
  fs.mkdirSync(path.join(caseDir, "fixture", "docs"), { recursive: true });
  fs.writeFileSync(path.join(caseDir, "fixture", "README.md"), "# 예시\n");
  fs.writeFileSync(path.join(caseDir, "fixture", "docs", "안내.md"), "안내\n");
  if (records) {
    fs.mkdirSync(path.join(caseDir, "records"));
    fs.writeFileSync(path.join(caseDir, "records", "진행상황.md"), "# 진행상황\n");
  }
  return { base, caseDir };
}
