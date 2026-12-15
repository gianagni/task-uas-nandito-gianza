import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { mapCategory, mapTask, type CategoryRow, type TaskRow } from '../lib/mappers';
import type { Category, Priority, Task, TaskStatus } from '../types';

export type TaskDraft = Omit<Task, 'id' | 'history' | 'locationOrNote'>;
export type TaskWithCategory = Task & { category: Category | null };

type JoinedTaskRow = TaskRow & { category: CategoryRow | null };
type TaskQuery = {
  ownerId: string;
  taskId?: string;
  status: 'loading' | 'ready' | 'error';
  items: TaskWithCategory[];
};

const selection = 'id,title,description,category_id,priority,status,due_date,note,history,category:categories(id,name,color,icon)';
const emptyTasks: TaskWithCategory[] = [];
const pageSize = 500;

export function filterTasks<T extends Task>(
  tasks: readonly T[],
  search: string,
  status: TaskStatus | 'all',
  priority: Priority | 'all',
  deadlineOrder: 'soonest' | 'latest',
): T[] {
  const term = search.trim().toLowerCase();
  const direction = deadlineOrder === 'soonest' ? 1 : -1;
  return tasks.filter((task) =>
    task.title.toLowerCase().includes(term) &&
    (status === 'all' || task.status === status) &&
    (priority === 'all' || task.priority === priority)
  ).sort((a, b) => direction * (Date.parse(a.deadline) - Date.parse(b.deadline)));
}

function mapJoinedTask(row: JoinedTaskRow): TaskWithCategory {
  return { ...mapTask(row), category: row.category ? mapCategory(row.category) : null };
}

// A string loads one task, undefined loads the list, and null skips the read.
export function useTasks(taskId?: string | null) {
  const { client, session } = useAuth();
  const ownerId = session?.user.id;
  const isFocused = useIsFocused();
  const [query, setQuery] = useState<TaskQuery | null>(null);
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    if (!isFocused || !client || !ownerId || taskId === null) return;
    const request = new AbortController();
    const updateQuery = (status: TaskQuery['status'], items?: TaskWithCategory[]) => {
      if (request.signal.aborted) return;
      setQuery((previous) => ({
        ownerId,
        taskId,
        status,
        items: items ?? (previous?.ownerId === ownerId && previous.taskId === taskId ? previous.items : emptyTasks),
      }));
    };
    updateQuery('loading');
    const deadline = setTimeout(() => {
      // Publish the timeout before aborting so late results are ignored.
      updateQuery('error');
      request.abort();
    }, 15_000);

    const selectTasks = () => client.from('tasks').select(selection).eq('user_id', ownerId);
    const load = async () => {
      try {
        if (taskId !== undefined) {
          const { data, error } = await selectTasks()
            .eq('id', taskId)
            .abortSignal(request.signal)
            .maybeSingle()
            .overrideTypes<JoinedTaskRow, { merge: false }>();
          if (error) throw error;
          updateQuery('ready', data ? [mapJoinedTask(data)] : []);
          return;
        }

        const items: TaskWithCategory[] = [];
        while (!request.signal.aborted) {
          const { data, error } = await selectTasks()
            .order('due_date')
            .order('id')
            .range(items.length, items.length + pageSize - 1)
            .abortSignal(request.signal)
            .overrideTypes<JoinedTaskRow[], { merge: false }>();
          if (request.signal.aborted) return;
          if (error) throw error;
          for (const row of data) items.push(mapJoinedTask(row));
          if (data.length < pageSize) {
            updateQuery('ready', items);
            return;
          }
        }
      } catch {
        updateQuery('error');
      } finally {
        clearTimeout(deadline);
      }
    };

    void load();
    return () => {
      clearTimeout(deadline);
      request.abort();
    };
  }, [client, isFocused, ownerId, revision, taskId]);

  async function saveTask(draft: TaskDraft, id?: string) {
    if (!client || !ownerId) throw new Error('Sign in to manage tasks.');
    const title = draft.title.trim();
    if (!title) throw new Error('Enter a task title.');
    if (!draft.categoryId) throw new Error('Choose a category.');
    const deadline = new Date(draft.deadline);
    if (Number.isNaN(deadline.getTime())) throw new Error('Choose a valid deadline.');

    const values = {
      title,
      description: draft.description.trim(),
      category_id: draft.categoryId,
      priority: draft.priority,
      status: draft.status,
      due_date: deadline.toISOString(),
    };
    const table = client.from('tasks');
    const mutation = id
      ? table.update(values).eq('user_id', ownerId).eq('id', id)
      : table.insert({ ...values, user_id: ownerId });
    const { data, error } = await mutation.select('id').maybeSingle();
    if (error?.code === '23503' || error?.code === '42501') {
      throw new Error('The task couldn’t be saved. Check that the selected category is still available.');
    }
    if (error) throw new Error('Couldn’t save the task. Try again.');
    if (!data) throw new Error('This task is no longer available.');
    return data.id as string;
  }

  async function changeStatus(id: string, status: TaskStatus) {
    if (!client || !ownerId) throw new Error('Sign in to manage tasks.');
    const { data, error } = await client
      .from('tasks')
      .update({ status })
      .eq('user_id', ownerId)
      .eq('id', id)
      .select(selection)
      .maybeSingle()
      .overrideTypes<JoinedTaskRow, { merge: false }>();
    if (error) throw new Error('Couldn’t update the task status. Try again.');
    if (!data) {
      reload();
      throw new Error('This task is no longer available.');
    }
    const updated = mapJoinedTask(data);
    setQuery((previous) => previous?.ownerId === ownerId && previous.taskId === taskId
      ? { ...previous, items: previous.items.map((item) => item.id === id ? updated : item) }
      : previous);
    reload();
  }

  async function deleteTask(id: string) {
    if (!client || !ownerId) throw new Error('Sign in to manage tasks.');
    const { error } = await client.from('tasks').delete().eq('user_id', ownerId).eq('id', id);
    if (error) throw new Error('Couldn’t delete the task. Try again.');
    setQuery((previous) => previous?.ownerId === ownerId && previous.taskId === taskId
      ? { ...previous, items: previous.items.filter((item) => item.id !== id) }
      : previous);
  }

  const current = query?.ownerId === ownerId && query?.taskId === taskId ? query : null;
  return {
    tasks: current?.items ?? emptyTasks,
    task: taskId ? current?.items[0] : undefined,
    status: !client || !ownerId ? 'error' : (taskId === null ? 'ready' : (current?.status ?? 'loading')),
    reload, saveTask, changeStatus, deleteTask,
  } as const;
}
