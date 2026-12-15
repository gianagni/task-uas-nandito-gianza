const minuteMs = 60_000;
const hourMs = 60 * minuteMs;

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  if (isSameDay(date, today)) return 'Today';
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  if (isSameDay(date, tomorrow)) return 'Tomorrow';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function formatDeadlineCountdown(iso: string): {
  label: string;
  isOverdue: boolean;
  isNear: boolean;
} {
  const remainingMs = new Date(iso).getTime() - Date.now();
  if (remainingMs < 0) {
    const hoursOverdue = Math.floor(-remainingMs / hourMs);
    let label = 'Overdue';
    if (hoursOverdue >= 24) {
      label = `${Math.floor(hoursOverdue / 24)}d overdue`;
    } else if (hoursOverdue > 0) {
      label = `${hoursOverdue}h overdue`;
    }
    return { label, isOverdue: true, isNear: false };
  }

  const isNear = remainingMs <= 4 * hourMs;
  if (remainingMs < hourMs) {
    const minutes = Math.max(1, Math.round(remainingMs / minuteMs));
    return { label: `Due in ${minutes}m`, isOverdue: false, isNear };
  }
  const hours = Math.round(remainingMs / hourMs);
  const label = hours < 24 ? `Due in ${hours}h` : `In ${Math.round(hours / 24)}d`;
  return { label, isOverdue: false, isNear };
}

export function getWeekDays(): Date[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() + index);
    return date;
  });
}

export function getMonthGrid(year: number, month: number): (Date | null)[] {
  const firstDay = new Date(year, month, 1);
  const startWeekday = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = [];
  for (let index = 0; index < startWeekday; index++) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(new Date(year, month, day));
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

export function toLocalDateInput(iso: string): string {
  const date = new Date(iso);
  const pad = (number: number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function toLocalTimeInput(iso: string): string {
  const date = new Date(iso);
  const pad = (number: number) => String(number).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function mergeLocalDeadline(current: Date, selected: Date, mode: 'date' | 'time'): Date | null {
  if (!Number.isFinite(current.getTime()) || !Number.isFinite(selected.getTime())) return null;
  const day = mode === 'date' ? selected : current;
  const time = mode === 'time' ? selected : current;
  const hours = time.getHours();
  const minutes = time.getMinutes();
  if (isSameDay(current, day) && current.getHours() === hours && current.getMinutes() === minutes) return current;

  const result = new Date(current.getTime());
  result.setFullYear(day.getFullYear(), day.getMonth(), day.getDate());
  result.setHours(hours, minutes, 0, 0);
  if (!isSameDay(result, day) || result.getHours() !== hours || result.getMinutes() !== minutes) return null;
  return result;
}
