import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CategoryEditor from '../components/CategoryEditor';
import { CategoryIcon } from '../components/Icons';
import { EmptyCategoriesIllustration } from '../components/Illustrations';
import { ConfirmDialog, EmptyState, ErrorState, Skeleton } from '../components/UI';
import { categoryForeground, fonts, radius } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { useCategories } from '../hooks/useCategories';
import type { Category } from '../types';

export default function CategoriesScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { categories, status, reload, saveCategory, deleteCategory } = useCategories();
  const [editor, setEditor] = useState<{ category?: Category } | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const deletingRef = useRef(false);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }

  async function confirmDelete() {
    if (!deleting || deletingRef.current) return;
    deletingRef.current = true;
    setDeleteBusy(true);
    setDeleteError('');
    try {
      await deleteCategory(deleting.id);
      setDeleting(null);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Couldn’t delete the category. Try again.');
    } finally {
      deletingRef.current = false;
      setDeleteBusy(false);
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={goBack}
            style={[styles.headerButton, { backgroundColor: colors.surface, borderColor: colors.divider }]}
          >
            <Ionicons accessible={false} name="arrow-back" size={21} color={colors.ink} />
          </Pressable>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>Categories</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add category"
            accessibilityState={{ disabled: status !== 'ready' }}
            disabled={status !== 'ready'}
            onPress={() => setEditor({})}
            style={[
              styles.headerButton,
              { backgroundColor: colors.orange, borderColor: colors.orange, opacity: status === 'ready' ? 1 : 0.55 },
            ]}
          >
            <Ionicons accessible={false} name="add" size={25} color={colors.onLime} />
          </Pressable>
        </View>

        {status === 'loading' && <Skeleton label="Loading categories" />}
        {status === 'error' && <ErrorState title="Couldn’t load categories" onRetry={reload} />}
        {status === 'ready' && (
          <FlatList
            data={categories}
            keyExtractor={(category) => category.id}
            contentContainerStyle={styles.list}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            ListEmptyComponent={
              <EmptyState
                title="No categories yet"
                description="Create a category to organize your tasks by color and icon."
                illustration={<EmptyCategoriesIllustration />}
                action={{ label: 'Add Category', onPress: () => setEditor({}) }}
              />
            }
            renderItem={({ item }) => (
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
                <View style={[styles.categoryIcon, { backgroundColor: item.color }]}>
                  <CategoryIcon icon={item.icon} color={categoryForeground(item.color)} />
                </View>
                <View style={styles.summary}>
                  <Text style={[styles.name, { color: colors.ink }]}>{item.name}</Text>
                  <Text style={[styles.count, { color: colors.muted }]}>
                    {item.taskCount} {item.taskCount === 1 ? 'task' : 'tasks'}
                  </Text>
                </View>
                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={'Edit ' + item.name}
                    onPress={() => setEditor({ category: item })}
                    style={[styles.action, { backgroundColor: colors.surfaceMuted }]}
                  >
                    <Ionicons accessible={false} name="pencil-outline" size={18} color={colors.ink} />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={'Delete ' + item.name}
                    onPress={() => {
                      setDeleteError('');
                      setDeleting(item);
                    }}
                    style={[styles.action, { backgroundColor: colors.surfaceMuted }]}
                  >
                    <Ionicons accessible={false} name="trash-outline" size={18} color={colors.ink} />
                  </Pressable>
                </View>
              </View>
            )}
          />
        )}
      </View>

      {editor && (
        <CategoryEditor category={editor.category} onSave={saveCategory} onClose={() => setEditor(null)} />
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete category?"
          message={'Delete “' + deleting.name + '”?'}
          confirmLabel="Delete Category"
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
          busy={deleteBusy}
          error={deleteError}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20 },
  content: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: 520 },
  header: { paddingTop: 12, paddingBottom: 18, flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerButton: { width: 48, height: 48, borderWidth: 1, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: fonts.displayHeavy, fontSize: 21, textAlign: 'center' },
  list: { paddingBottom: 22 },
  separator: { height: 10 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12,
    borderWidth: 1, borderRadius: radius.card,
  },
  categoryIcon: { width: 48, height: 48, borderRadius: radius.input, alignItems: 'center', justifyContent: 'center' },
  summary: { flex: 1, minWidth: 0, gap: 3 },
  name: { fontFamily: fonts.displayBold, fontSize: 16 },
  count: { fontFamily: fonts.bodyMedium, fontSize: 13 },
  actions: { flexDirection: 'row', gap: 5 },
  action: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
