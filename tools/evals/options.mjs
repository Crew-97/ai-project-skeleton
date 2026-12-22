// tools/evals/options.mjs — run 명령의 옵션을 확인한다. 오타를 무시하면 전체 사례가 실행되어 사용량이 든다.
import { AIS } from "./runner.mjs";

const DEFAULTS = { ai: "claude", repeat: 3, concurrency: 4, budget: 0.5 };
const KNOWN = ["_", "rules", "ai", "model", "repeat", "case", "budget", "concurrency", "save"];
const SAVE_NAME = /^[\p{L}\d_-][\p{L}\d._-]*$/u;

function positive(a, key, { integer }) {
  const value = Number(a[key] ?? DEFAULTS[key]);
  if (typeof a[key] === "boolean" || !(value > 0) || (integer && !Number.isInteger(value))) throw new Error(`--${key}에는 0보다 큰 ${integer ? "정수" : "수"}를 적는다.`);
  return value;
}

export function runOptions(a) {
  const unknown = Object.keys(a).filter((key) => !KNOWN.includes(key));
  if (unknown.length) throw new Error(`모르는 옵션: ${unknown.map((key) => `--${key}`).join(", ")}`);
  if (typeof a.rules !== "string") throw new Error("--rules에 none, current 또는 Git ref를 적는다.");
  if (a.save !== undefined && !(typeof a.save === "string" && SAVE_NAME.test(a.save))) throw new Error("--save에는 폴더 구분 없이 이름만 적는다.");
  const ai = a.ai ?? DEFAULTS.ai;
  if (!AIS.includes(ai)) throw new Error(`지원하지 않는 AI: ${ai} (가능: ${AIS.join(", ")})`);
  return {
    ai, rules: a.rules, save: a.save,
    model: typeof a.model === "string" ? a.model : undefined,
    cases: a.case === undefined ? [] : [].concat(a.case),
    repeat: positive(a, "repeat", { integer: true }),
    concurrency: positive(a, "concurrency", { integer: true }),
    budget: positive(a, "budget", { integer: false }),
  };
}
