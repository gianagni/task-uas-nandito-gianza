import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CategoryIcon } from '../../components/Icons';
import { PriorityPill, StatusPill, TaskHeader, TaskStatusSheet } from '../../components/TaskUI';
import { ConfirmDialog, EmptyState, ErrorState, Skeleton } from '../../components/UI';
import { categoryForeground, fonts, radius } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { useTasks } from '../../hooks/useTasks';
import { formatTime } from '../../lib/date';

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function TaskDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { task, status, reload, changeStatus, deleteTask } = useTasks(typeof id === 'string' ? id : null);
  const [statusOpen, setStatusOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const deleting = useRef(false);

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/tasks');
  }

  async function confirmDelete() {
    if (!task || deleting.current) return;
    deleting.current = true;
    setDeleteBusy(true);
    setDeleteError('');
    try {
      await deleteTask(task.id);
      setDeleteOpen(false);
      back();
    } catch (failure) {
      setDeleteError(failure instanceof Error ? failure.message : 'Couldn’t delete the task. Try again.');
    } finally {
      deleting.current = false;
      setDeleteBusy(false);
    }
  }

  const category = task?.category;
  const categoryColor = category?.color ?? colors.surfaceMuted;
  const categoryInk = category ? categoryForeground(categoryColor) : colors.ink;
  const hasTask = task && status !== 'error';

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]}>
      <View style={styles.content}>
        <TaskHeader
          title="Task Detail"
          onClose={back}
          action={hasTask ? {
            icon: 'pencil-outline',
            label: 'Edit task',
            onPress: () => router.push({ pathname: '/task-form', params: { id: task.id } }),
          } : undefined}
        />
        {!task && status === 'loading' && <Skeleton label="Loading task detail" />}
        {status === 'error' && <ErrorState title="Couldn’t load the task" onRetry={reload} />}
        {!task && status === 'ready' && (
          <EmptyState title="Task unavailable" description="This task may have been deleted." action={{ label: 'Go Back', onPress: back }} />
        )}
        {hasTask && (
          <ScrollView contentContainerStyle={styles.sections}>
            <View style={[styles.ticket, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
              <View style={[styles.category, { backgroundColor: categoryColor }]}>
                <CategoryIcon icon={category?.icon ?? 'briefcase'} color={categoryInk} size={16} />
                <Text style={[styles.categoryLabel, { color: categoryInk }]}>{category?.name ?? 'Category unavailable'}</Text>
              </View>
              <Text accessibilityRole="header" style={[styles.taskTitle, { color: colors.ink }]}>{task.title}</Text>
              <View style={styles.pills}>
                <PriorityPill priority={task.priority} />
                <StatusPill status={task.status} onPress={() => setStatusOpen(true)} />
              </View>
              <View style={[styles.deadline, { borderTopColor: colors.divider }]}>
                <Ionicons accessible={false} name="calendar-outline" size={19} color={colors.ink} />
                <View style={styles.deadlineCopy}>
                  <Text style={[styles.meta, { color: colors.muted }]}>Deadline</Text>
                  <Text style={[styles.body, { color: colors.ink }]}>{formatDate(task.deadline)} · {formatTime(task.deadline)}</Text>
                </View>
              </View>
            </View>

            <View style={styles.section}>
              <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.ink }]}>Description</Text>
              <Text style={[styles.body, { color: task.description ? colors.ink : colors.muted }]}>{task.description || 'No description.'}</Text>
              {!!task.locationOrNote && <Text style={[styles.body, { color: colors.ink }]}>{task.locationOrNote}</Text>}
            </View>

            <View style={styles.section}>
              <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.ink }]}>History</Text>
              {task.history.length ? (
                <View style={[styles.timeline, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
                  {task.history.map((event, index) => (
                    <View key={event.id} style={styles.event}>
                      <View style={styles.eventRail}>
                        <View style={[styles.eventDot, { backgroundColor: index === task.history.length - 1 ? colors.orange : colors.ink }]} />
                        {index < task.history.length - 1 && <View style={[styles.eventLine, { backgroundColor: colors.divider }]} />}
                      </View>
                      <View style={styles.eventText}>
                        <Text style={[styles.eventLabel, { color: colors.ink }]}>{event.action}</Text>
                        {!!event.detail && <Text style={[styles.body, { color: colors.ink }]}>{event.detail}</Text>}
                        <Text style={[styles.meta, { color: colors.muted }]}>{formatDate(event.timestamp)} · {formatTime(event.timestamp)}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : <Text style={[styles.body, { color: colors.muted }]}>No history yet.</Text>}
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() => { setDeleteError(''); setDeleteOpen(true); }}
              style={[styles.delete, { borderColor: colors.danger }]}
            >
              <Ionicons accessible={false} name="trash-outline" size={18} color={colors.ink} />
              <Text style={[styles.eventLabel, { color: colors.ink }]}>Delete Task</Text>
            </Pressable>
          </ScrollView>
        )}
      </View>
      {statusOpen && task && (
        <TaskStatusSheet task={task} onClose={() => setStatusOpen(false)} onChange={(next) => changeStatus(task.id, next)} />
      )}
      {deleteOpen && task && (
        <ConfirmDialog
          title="Delete task?"
          message={'Delete “' + task.title + '”?'}
          confirmLabel="Delete Task"
          onCancel={() => setDeleteOpen(false)}
          onConfirm={confirmDelete}
          busy={deleteBusy}
          error={deleteError}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20 },
  content: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: 560 },
  sections: { gap: 22, paddingBottom: 24 },
  ticket: { gap: 12, padding: 18, borderWidth: 1, borderRadius: radius.card },
  category: { alignSelf: 'flex-start', alignItems: 'center', flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 6, gap: 6, borderRadius: radius.pill },
  categoryLabel: { fontFamily: fonts.bodyBold, fontSize: 13, flexShrink: 1 },
  taskTitle: { fontFamily: fonts.displayHeavy, fontSize: 27 },
  pills: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  deadline: { borderTopWidth: 1, paddingTop: 11, flexDirection: 'row', alignItems: 'center', gap: 9 },
  deadlineCopy: { gap: 3, flexShrink: 1 },
  meta: { fontFamily: fonts.body, fontSize: 13 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  section: { gap: 8 },
  sectionTitle: { fontFamily: fonts.displayHeavy, fontSize: 17 },
  timeline: { padding: 14, borderWidth: 1, borderRadius: radius.card },
  event: { flexDirection: 'row', gap: 10 },
  eventRail: { width: 12, alignItems: 'center', paddingTop: 5 },
  eventDot: { width: 9, height: 9, borderRadius: radius.pill },
  eventLine: { width: 2, flex: 1 },
  eventText: { flex: 1, paddingBottom: 12, gap: 4 },
  eventLabel: { fontFamily: fonts.bodyBold, fontSize: 14 },
  delete: { minHeight: 48, borderWidth: 1, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
});
