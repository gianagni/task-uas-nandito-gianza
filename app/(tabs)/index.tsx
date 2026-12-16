import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useBottomTabBarHeight } from 'expo-router/js-tabs';
import { useCallback, useMemo, useState } from 'react';
import { AppState, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TaskFlowMark } from '../../components/Illustrations';
import ProgressCard from '../../components/ProgressCard';
import { TaskStatusSheet, TicketCard } from '../../components/TaskUI';
import { EmptyState, ErrorState, Skeleton, TabScreenHeader } from '../../components/UI';
import { fonts, radius } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useTasks, type TaskWithCategory } from '../../hooks/useTasks';
import { summarizeHomeTasks } from '../../lib/home';

export default function HomeScreen() {
  const { colors } = useTheme();
  const { profileStatus, retryProfile } = useAuth();
  const router = useRouter();
  const paddingBottom = useBottomTabBarHeight() + 16 + 56 + 16;
  const { tasks, status, reload, changeStatus } = useTasks();
  const [now, setNow] = useState(Date.now);
  const [editingStatus, setEditingStatus] = useState<TaskWithCategory | null>(null);
  const summary = useMemo(() => summarizeHomeTasks(tasks, new Date(now)), [tasks, now]);
  const showTasks = status === 'ready' || (status === 'loading' && tasks.length > 0);

  useFocusEffect(useCallback(() => {
    setNow(Date.now());
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(Date.now());
    });
    return () => subscription.remove();
  }, []));

  useFocusEffect(useCallback(() => {
    const delay = Math.max(1, summary.nextUpdateAt - Date.now());
    const timer = setTimeout(() => setNow(Date.now()), delay);
    return () => clearTimeout(timer);
  }, [now, summary.nextUpdateAt]));

  const addTask = () => router.push('/task-form');
  const openTasks = () => router.navigate('/(tabs)/tasks');
  const localDate = new Date(now).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: colors.bg }]}>
      <View style={styles.content}>
        <TabScreenHeader
          title="Home"
          actions={
            <Pressable
              accessibilityRole="button"
              onPress={() => router.navigate('/categories')}
              style={[styles.categories, { backgroundColor: colors.surface, borderColor: colors.divider }]}
            >
              <Text numberOfLines={1} style={[styles.navigationLabel, { color: colors.ink }]}>Categories</Text>
            </Pressable>
          }
        />
        <FlatList
          data={showTasks ? summary.todayTasks : []}
          keyExtractor={(task) => task.id}
          contentContainerStyle={{ paddingBottom }}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListHeaderComponent={
            <View style={styles.listHeader}>
              <View style={styles.introRow}>
                <View style={styles.intro}>
                  <View style={styles.brand}>
                    <TaskFlowMark size={35} />
                    <Text numberOfLines={1} style={[styles.brandName, { color: colors.ink }]}>TaskFlow</Text>
                  </View>
                  <Text numberOfLines={1} style={[styles.date, { color: colors.muted }]}>{localDate}</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.navigate('/(tabs)/calendar')}
                  style={[styles.calendar, { backgroundColor: colors.surface, borderColor: colors.divider }]}
                >
                  <Ionicons accessible={false} name="calendar-outline" size={18} color={colors.ink} />
                  <Text numberOfLines={1} style={[styles.navigationLabel, { color: colors.ink }]}>Calendar</Text>
                </Pressable>
              </View>
              {profileStatus === 'error' && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Retry profile setup"
                  onPress={retryProfile}
                  style={[styles.profileRetry, { borderColor: colors.divider, backgroundColor: colors.surface }]}
                >
                  <Text style={[styles.navigationLabel, { color: colors.ink }]}>Retry profile setup</Text>
                </Pressable>
              )}
              {showTasks && (
                <ProgressCard
                  total={summary.total}
                  unfinished={summary.unfinished}
                  finished={summary.finished}
                  nearDeadline={summary.nearDeadline}
                  completionPercentage={summary.completionPercentage}
                />
              )}
              <View style={styles.sectionHeader}>
                <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.ink }]}>Today’s Tasks</Text>
                <Pressable accessibilityRole="button" onPress={openTasks} style={styles.allTasks}>
                  <Text style={[styles.navigationLabel, { color: colors.ink }]}>All Tasks</Text>
                  <Ionicons accessible={false} name="arrow-forward-outline" size={17} color={colors.ink} />
                </Pressable>
              </View>
            </View>
          }
          ListEmptyComponent={
            status === 'error' ? <ErrorState title="Couldn’t load tasks" onRetry={reload} /> :
            !showTasks ? <Skeleton label="Loading your dashboard" /> :
            summary.total ? (
              <EmptyState
                title="No tasks due today"
                description="Open All Tasks to see the rest of your schedule."
                illustration={<Ionicons accessible={false} name="calendar-outline" size={38} color={colors.ink} />}
              />
            ) : (
              <EmptyState
                title="No tasks yet"
                description="Create your first task to start tracking deadlines."
                action={{ label: 'Create Task', onPress: addTask }}
              />
            )
          }
          renderItem={({ item }) => (
            <TicketCard
              task={item}
              onOpen={() => router.push({ pathname: '/task/[id]', params: { id: item.id } })}
              onStatusPress={() => setEditingStatus(item)}
            />
          )}
        />
      </View>
      {editingStatus && (
        <TaskStatusSheet
          task={editingStatus}
          onClose={() => setEditingStatus(null)}
          onChange={(next) => changeStatus(editingStatus.id, next)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20 },
  content: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: 560 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  brandName: { flexShrink: 1, fontFamily: fonts.displayHeavy, fontSize: 17 },
  categories: { flexShrink: 0, minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderRadius: radius.pill, justifyContent: 'center' },
  navigationLabel: { fontFamily: fonts.bodyBold, fontSize: 13 },
  listHeader: { gap: 12, marginTop: 12, marginBottom: 8 },
  introRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  intro: { flex: 1, minWidth: 0, gap: 2 },
  calendar: { flexShrink: 0, minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', gap: 6 },
  date: { fontFamily: fonts.bodySemibold, fontSize: 14 },
  profileRetry: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44, borderWidth: 1, paddingHorizontal: 12, borderRadius: radius.pill },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionTitle: { flexShrink: 1, fontFamily: fonts.displayHeavy, fontSize: 20 },
  allTasks: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5 },
  separator: { height: 10 },
});
