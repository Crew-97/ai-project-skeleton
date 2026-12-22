// tools/evals/cases.mjs — evals/cases/<id>/ 의 사례를 읽고, AI를 부르기 전에 형식 오류를 찾는다.
//   case.json  제목·근거(실패 번호나 규칙 문장)·지켜야 할 행동·검사
//   prompt.md  AI에게 줄 요청
//   fixture/   작업 폴더에 놓을 파일   records/  기록 브랜치에 놓을 파일(선택)
import fs from "node:fs";
import path from "node:path";
import { CHECK_TYPES } from "./grade.mjs";

export const KINDS = ["해야 함", "하지 말아야 함"];
const REQUIRED = ["title", "kind", "behavior", "checks"];

/** 실패 기록 표의 첫 칸에 적힌 번호(F01 형식). */
export function failureIds(ledger) {
  return [...ledger.matchAll(/^\| (F\d{2,}) \|/gm)].map((m) => m[1]);
}

export function loadCases(dir) {
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .map((id) => {
      const caseDir = path.join(dir, id);
      const promptFile = path.join(caseDir, "prompt.md");
      const spec = JSON.parse(fs.readFileSync(path.join(caseDir, "case.json"), "utf8"));
      return { ...spec, id, dir: caseDir, prompt: fs.existsSync(promptFile) ? fs.readFileSync(promptFile, "utf8").trim() : "" };
    });
}

function checkErrors(check) {
  if (!CHECK_TYPES.includes(check.type)) return [`모르는 검사 종류 ${check.type}`];
  if (check.pattern === undefined) return [];
  try {
    new RegExp(check.pattern, check.flags ?? "iu");
    return [];
  } catch {
    return [`잘못된 정규식 ${check.pattern}`];
  }
}

/** 사례는 실제 실패(failure)나 지금 있는 규칙 문장(rule) 중 하나를 근거로 둔다. */
function basisErrors(item, known) {
  if (!item.failure && !item.rule) return ["근거가 없다. failure나 rule을 적는다"];
  const errors = [];
  if (item.failure && !known.failures.includes(item.failure)) errors.push(`실패 기록에 ${item.failure}이 없다`);
  if (item.rule && !known.rules.includes(item.rule)) errors.push(`AGENTS.md에 이 규칙 문장이 없다: ${item.rule}`);
  return errors;
}

function caseErrors(item, known, ids) {
  const errors = REQUIRED.filter((key) => !item[key] || item[key].length === 0).map((key) => `${key} 값이 없다`);
  if (item.kind && !KINDS.includes(item.kind)) errors.push(`kind는 ${KINDS.join("·")} 중 하나다`);
  if (!item.prompt) errors.push("prompt.md가 없거나 비어 있다");
  if (item.pair && !ids.includes(item.pair)) errors.push(`짝 사례 ${item.pair}가 없다`);
  return [...errors, ...basisErrors(item, known), ...(item.checks ?? []).flatMap(checkErrors)].map((message) => `${item.id}: ${message}`);
}

/** known: { failures: 실패 번호 목록, rules: AGENTS.md 본문 } */
export function validateCases(cases, known) {
  const ids = cases.map((item) => item.id);
  return cases.flatMap((item) => caseErrors(item, known, ids));
}
