import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import TaskEditor from '../components/TaskEditor';
import { TaskHeader } from '../components/TaskUI';
import { ActionButton, EmptyState, ErrorState, Skeleton } from '../components/UI';
import { fonts, radius } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { useCategories } from '../hooks/useCategories';
import { useTasks } from '../hooks/useTasks';

export default function TaskFormScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = id !== undefined;
  const { colors } = useTheme();
  const { task, status, reload, saveTask } = useTasks(typeof id === 'string' ? id : null);
  const categories = useCategories();

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/tasks');
  }

  function saved(taskId: string) {
    if (!navigation.isFocused()) return;
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/task/[id]', params: { id: taskId } });
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]}>
      {editing && !task ? (
        <>
          <TaskHeader title="Edit Task" closeIcon="close" onClose={close} />
          {status === 'loading' ? <Skeleton label="Loading task" /> :
            status === 'error' ? <ErrorState title="Couldn’t load the task" onRetry={reload} /> :
            <EmptyState title="Task unavailable" description="This task may have been deleted." action={{ label: 'Close', onPress: close }} />}
        </>
      ) : (
        <>
          {editing && status === 'error' && (
            <View style={[styles.refreshError, { backgroundColor: colors.surface, borderColor: colors.danger }]}>
              <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.refreshMessage, { color: colors.ink }]}>
                Couldn’t refresh the task.
              </Text>
              <ActionButton label="Retry" tone="secondary" onPress={reload} />
            </View>
          )}
          <TaskEditor
            key={task?.id ?? 'new'}
            task={task}
            categories={categories.categories}
            categoryStatus={categories.status}
            reloadCategories={categories.reload}
            onCategories={() => router.push('/categories')}
            onClose={close}
            onSaved={saved}
            onSave={saveTask}
          />
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 20 },
  refreshError: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: radius.input, padding: 8 },
  refreshMessage: { flex: 1, fontFamily: fonts.bodySemibold, fontSize: 14 },
});
