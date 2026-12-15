import type {
  Category,
  Priority,
  Task,
  TaskHistoryEntry,
  TaskStatus,
  UserProfile,
} from '../types';
import { categoryIcons } from '../types';

export interface TaskRow {
  id: string;
  title: string;
  description: string;
  category_id: string;
  priority: Priority;
  status: TaskStatus;
  due_date: string;
  note: string | null;
  history: TaskHistoryEntry[];
}

export interface CategoryRow {
  id: string;
  name: string;
  color: string;
  icon: string;
}

export interface ProfileRow {
  id: string;
  name: string;
  avatar_url: string | null;
}

export function mapTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    categoryId: row.category_id,
    priority: row.priority,
    status: row.status,
    deadline: row.due_date,
    locationOrNote: row.note ?? undefined,
    history: row.history,
  };
}

export function mapCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    icon: categoryIcons.find((icon) => icon === row.icon) ?? 'briefcase',
  };
}

export function mapProfile(row: ProfileRow, email: string): UserProfile {
  return {
    id: row.id,
    name: row.name,
    email,
    avatarUrl: row.avatar_url ?? undefined,
  };
}
