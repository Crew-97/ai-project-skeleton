#!/usr/bin/env node
// tools/test.mjs — tools/tests/의 테스트를 모두 실행한다. Node 20은 --test에 글롭을 쓸 수 없어 파일 목록을 만들어 넘긴다.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "tests");
const files = fs.readdirSync(dir).filter((name) => name.endsWith(".test.mjs")).map((name) => path.join(dir, name));
process.exit(spawnSync(process.execPath, ["--test", ...files], { stdio: "inherit" }).status ?? 1);
