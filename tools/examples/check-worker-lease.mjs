// 배정 하나를 공유하는 두 작업의 유한 모델. 끝난 작업이 종료 통지를 재전송할 수 있다.
const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== "--unguarded")) {
  console.error("사용법: node check-worker-lease.mjs [--unguarded]");
  process.exit(2);
}
const unguarded = args.includes("--unguarded");
const initial = { owner: null, phase: ["waiting", "waiting"] };
const queue = [{ state: initial, trace: [] }];
const seen = new Set([JSON.stringify(initial)]);

function* transitions(state) {
  for (const [worker, phase] of state.phase.entries()) {
    const next = structuredClone(state);
    if (phase === "waiting" && state.owner === null) {
      next.owner = worker;
      next.phase[worker] = "working";
      yield [worker + " 배정", next];
    }
    if (phase === "working" || phase === "done") {
      next.phase[worker] = "done";
      if (unguarded || state.owner === worker) next.owner = null;
      yield [worker + (phase === "working" ? " 종료" : " 종료 재전송"), next];
    }
  }
}

for (let i = 0; i < queue.length; i++) {
  const { state, trace } = queue[i];
  // 소유자로 등록된 작업과 실제 수행 중인 작업이 정확히 일치해야 한다.
  if (!state.phase.every((phase, worker) => (phase === "working") === (state.owner === worker))) {
    console.error("반례: " + trace.join(" → "));
    console.error(JSON.stringify(state));
    process.exit(1);
  }
  for (const [action, next] of transitions(state)) {
    const key = JSON.stringify(next);
    if (seen.has(key)) continue;
    seen.add(key);
    queue.push({ state: next, trace: [...trace, action] });
  }
}
console.log("도달 가능한 상태 " + seen.size + "개에서 소유권 불변식 성립");
