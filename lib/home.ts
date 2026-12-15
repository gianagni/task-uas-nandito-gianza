import type { Task } from '../types';
import { isSameDay } from './date';

const deadlineWindowMs = 4 * 60 * 60 * 1000;

export function summarizeHomeTasks<T extends Task>(tasks: readonly T[], now: Date) {
  const todayTasks: T[] = [];
  const nowMs = now.getTime();
  const tomorrow = new Date(nowMs);
  let nextUpdateAt = tomorrow.setHours(24, 0, 0, 0);
  let finished = 0;
  let nearDeadline = 0;

  for (const task of tasks) {
    const deadline = new Date(task.deadline);
    if (isSameDay(deadline, now)) todayTasks.push(task);

    if (task.status === 'done') {
      finished += 1;
      continue;
    }

    const entersWindowAt = deadline.getTime() - deadlineWindowMs;
    if (entersWindowAt <= nowMs) nearDeadline += 1;
    else if (entersWindowAt < nextUpdateAt) nextUpdateAt = entersWindowAt;
  }

  todayTasks.sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline));
  const total = tasks.length;
  return {
    total,
    finished,
    unfinished: total - finished,
    nearDeadline,
    completionPercentage: total ? Math.round((finished / total) * 100) : 0,
    todayTasks,
    nextUpdateAt,
  };
}
