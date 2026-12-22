export function isOverdue(task, now) {
  return !task.done && new Date(task.due) < now;
}
