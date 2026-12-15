export type Priority = 'high' | 'medium' | 'low';
export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type ThemeMode = 'light' | 'dark' | 'system';

export const categoryIcons = [
  'briefcase',
  'user',
  'book',
  'bag',
  'heart',
  'wallet',
  'sparkles',
  'home',
] as const;

export type CategoryIconId = (typeof categoryIcons)[number];

export interface Category {
  id: string;
  name: string;
  color: string;
  icon: CategoryIconId;
}

export interface TaskHistoryEntry {
  id: string;
  timestamp: string;
  action: string;
  detail?: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  categoryId: string;
  priority: Priority;
  status: TaskStatus;
  deadline: string;
  locationOrNote?: string;
  history: TaskHistoryEntry[];
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}
