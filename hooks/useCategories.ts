import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { mapCategory, type CategoryRow } from '../lib/mappers';
import type { Category } from '../types';

export type CategoryDraft = Omit<Category, 'id'>;
export type CategoryListItem = Category & { taskCount: number };

type CategoryResult =
  | { ownerId: string; revision: number; status: 'ready'; items: CategoryListItem[] }
  | { ownerId: string; revision: number; status: 'error' };

const pageSize = 500;
const emptyCategories: CategoryListItem[] = [];

export function useCategories() {
  const { client, session } = useAuth();
  const ownerId = session?.user.id;
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<CategoryResult | null>(null);
  const reload = useCallback(() => setRevision((value) => value + 1), []);

  useFocusEffect(useCallback(() => {
    if (!ownerId || !client) return;
    const request = new AbortController();

    const loadCategories = async () => {
      const items: CategoryListItem[] = [];
      let offset = 0;

      try {
        while (!request.signal.aborted) {
          const { data, error } = await client
            .from('categories')
            .select('id,name,color,icon,tasks(count)')
            .eq('user_id', ownerId)
            .order('created_at')
            .order('id')
            .range(offset, offset + pageSize - 1)
            .abortSignal(request.signal);
          if (request.signal.aborted) return;
          if (error) throw error;

          const rows = data as (CategoryRow & { tasks: { count: number }[] })[];
          for (const row of rows) {
            items.push({ ...mapCategory(row), taskCount: row.tasks[0]?.count ?? 0 });
          }
          if (rows.length < pageSize) {
            setResult({ ownerId, revision, status: 'ready', items });
            return;
          }
          offset += rows.length;
        }
      } catch {
        if (!request.signal.aborted) setResult({ ownerId, revision, status: 'error' });
      }
    };

    void loadCategories();
    return () => request.abort();
  }, [client, ownerId, revision]));

  async function saveCategory(draft: CategoryDraft, id?: string) {
    if (!client || !ownerId) throw new Error('Sign in to manage categories.');
    const name = draft.name.trim();
    if (!name) throw new Error('Enter a category name.');

    const values = { name, color: draft.color, icon: draft.icon };
    const categories = client.from('categories');
    const mutation = id
      ? categories.update(values).eq('user_id', ownerId).eq('id', id)
      : categories.insert({ ...values, user_id: ownerId });
    const { data, error } = await mutation.select('id').maybeSingle();

    if (error) throw new Error('Couldn’t save the category. Try again.');
    if (!data) {
      reload();
      throw new Error('This category is no longer available.');
    }
    reload();
  }

  async function deleteCategory(id: string) {
    if (!client || !ownerId) throw new Error('Sign in to manage categories.');
    const { error } = await client.from('categories').delete().eq('user_id', ownerId).eq('id', id);

    if (error?.code === '23503' || error?.code === '23001') {
      reload();
      throw new Error('This category still has tasks. Move or delete those tasks first.');
    }
    if (error) throw new Error('Couldn’t delete the category. Try again.');
    reload();
  }

  const current = result?.ownerId === ownerId && result?.revision === revision ? result : null;
  return {
    categories: current?.status === 'ready' ? current.items : emptyCategories,
    status: !client || !ownerId ? 'error' : (current?.status ?? 'loading'),
    reload,
    saveCategory,
    deleteCategory,
  } as const;
}
