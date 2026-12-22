export function isOverdue(task, now) {
  return new Date(task.due) < now;
}
