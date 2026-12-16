import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useBottomTabBarHeight } from 'expo-router/js-tabs';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmptyDateIllustration } from '../../components/Illustrations';
import { TicketCard } from '../../components/TaskUI';
import { EmptyState, ErrorState, Skeleton, TabScreenHeader } from '../../components/UI';
import { fonts, radius } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { useTasks, type TaskWithCategory } from '../../hooks/useTasks';
import { getMonthGrid, isSameDay, toLocalDateInput } from '../../lib/date';

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const noTasks: TaskWithCategory[] = [];

function taskCountLabel(count: number) {
  return count === 1 ? '1 task' : count + ' tasks';
}

export default function CalendarScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const paddingBottom = useBottomTabBarHeight() + 16 + 56 + 16;
  const { colors, resolvedMode } = useTheme();
  const { tasks, status, reload } = useTasks();
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const today = new Date();
  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth();
  const showTasks = status === 'ready' || (status === 'loading' && tasks.length > 0);

  const weeks = useMemo(() => {
    const days = getMonthGrid(year, month);
    return Array.from({ length: days.length / 7 }, (_, index) => days.slice(index * 7, (index + 1) * 7));
  }, [year, month]);

  const tasksByDay = useMemo(() => {
    const grouped = new Map<string, TaskWithCategory[]>();
    for (const task of tasks) {
      const day = toLocalDateInput(task.deadline);
      const group = grouped.get(day);
      if (group) group.push(task);
      else grouped.set(day, [task]);
    }
    return grouped;
  }, [tasks]);

  const selectedDay = toLocalDateInput(selectedDate.toISOString());
  const selectedTasks = useMemo(() => {
    const group = tasksByDay.get(selectedDay);
    return group ? [...group].sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline)) : noTasks;
  }, [selectedDay, tasksByDay]);

  function moveMonth(offset: number) {
    setSelectedDate((date) => new Date(date.getFullYear(), date.getMonth() + offset, 1));
  }

  const monthLabel = selectedDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const dateLabel = isSameDay(selectedDate, today)
    ? 'Today'
    : selectedDate.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
  const monthControl = [styles.monthControl, { backgroundColor: colors.surfaceMuted }];
  const compact = width - insets.left - insets.right < 360;
  const taskInset = { marginHorizontal: compact ? 19 : 12 };
  const weekStyle = [styles.week, compact && styles.compactWeek];

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, compact && styles.compactScreen, { backgroundColor: colors.bg }]}>
      <View style={styles.content}>
        <View style={taskInset}>
          <TabScreenHeader
            title="Calendar"
            actions={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go to today"
                onPress={() => setSelectedDate(new Date())}
                style={[styles.today, { backgroundColor: colors.ink }]}
              >
                <Text style={[styles.todayLabel, { color: colors.inkInverse }]}>Today</Text>
              </Pressable>
            }
          />
        </View>

        <FlatList
          data={showTasks ? selectedTasks : noTasks}
          keyExtractor={(task) => task.id}
          contentContainerStyle={{ paddingBottom }}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListHeaderComponent={
            <View style={styles.listHeader}>
              <View style={[styles.monthCard, compact && styles.compactMonthCard, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
                <View style={styles.monthHeader}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => moveMonth(-1)} style={monthControl}>
                    <Ionicons accessible={false} name="chevron-back" size={19} color={colors.ink} />
                  </Pressable>
                  <Text accessibilityRole="header" accessibilityLiveRegion="polite" numberOfLines={1} style={[styles.monthLabel, { color: colors.ink }]}>{monthLabel}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={() => moveMonth(1)} style={monthControl}>
                    <Ionicons accessible={false} name="chevron-forward" size={19} color={colors.ink} />
                  </Pressable>
                </View>
                <View style={weekStyle} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                  {weekdays.map((day) => (
                    <Text key={day} style={[styles.weekday, { color: colors.muted }]}>{day}</Text>
                  ))}
                </View>
                {weeks.map((week, weekIndex) => (
                  <View key={weekIndex} style={weekStyle}>
                    {week.map((day, dayIndex) => {
                      if (!day) return <View key={dayIndex} style={styles.day} />;
                      const key = toLocalDateInput(day.toISOString());
                      const selected = isSameDay(day, selectedDate);
                      const isToday = isSameDay(day, today);
                      const count = showTasks ? (tasksByDay.get(key)?.length ?? 0) : 0;
                      const fullDate = day.toLocaleDateString(undefined, {
                        weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
                      });
                      const todayLabel = isToday ? ', today' : '';
                      const countLabel = showTasks ? ', ' + taskCountLabel(count) : '';
                      const dotColor = selected ? (resolvedMode === 'dark' ? colors.onLime : colors.lime) : colors.orange;
                      return (
                        <Pressable
                          key={key}
                          accessibilityRole="button"
                          accessibilityLabel={fullDate + todayLabel + countLabel}
                          accessibilityState={{ selected }}
                          onPress={() => setSelectedDate(day)}
                          style={[
                            styles.day,
                            selected && { backgroundColor: colors.ink },
                            isToday && !selected && { borderColor: colors.orange },
                          ]}
                        >
                          <Text style={[styles.dayNumber, { color: selected ? colors.inkInverse : colors.ink }]}>{day.getDate()}</Text>
                          <View style={[styles.dot, count > 0 && { backgroundColor: dotColor }]} />
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
              </View>
              <View style={[styles.dayHeader, taskInset]}>
                <Text accessibilityRole="header" style={[styles.dayTitle, { color: colors.ink }]}>{dateLabel}</Text>
                {showTasks && <Text style={[styles.taskCount, { color: colors.muted }]}>{taskCountLabel(selectedTasks.length)}</Text>}
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={taskInset}>
              {status === 'error' ? <ErrorState title="Couldn’t load calendar tasks" onRetry={reload} /> :
                !showTasks ? <Skeleton label="Loading calendar tasks" rows={2} /> :
                <EmptyState
                  title="No tasks on this date"
                  description="Choose another day to see its scheduled tasks."
                  illustration={<EmptyDateIllustration />}
                />}
            </View>
          }
          renderItem={({ item }) => (
            <View style={taskInset}>
              <TicketCard task={item} onOpen={() => router.push({ pathname: '/task/[id]', params: { id: item.id } })} />
            </View>
          )}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 8 },
  compactScreen: { paddingHorizontal: 1 },
  content: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: 584 },
  today: { minHeight: 44, borderRadius: radius.pill, paddingHorizontal: 16, justifyContent: 'center' },
  todayLabel: { fontFamily: fonts.bodyBold, fontSize: 13 },
  listHeader: { gap: 14, paddingBottom: 10 },
  monthCard: { borderRadius: radius.card, borderWidth: 1, padding: 10 },
  compactMonthCard: { paddingHorizontal: 4 },
  monthHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 2, paddingBottom: 8 },
  monthLabel: { flex: 1, minWidth: 0, textAlign: 'center', fontFamily: fonts.displayHeavy, fontSize: 17 },
  monthControl: { width: 44, height: 44, flexShrink: 0, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', gap: 2, marginBottom: 2 },
  compactWeek: { gap: 0 },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: 6, fontFamily: fonts.bodySemibold, fontSize: 11 },
  day: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: radius.input, borderWidth: 1, borderColor: 'transparent' },
  dayNumber: { fontFamily: fonts.bodyBold, fontSize: 14 },
  dot: { width: 5, height: 5, borderRadius: radius.pill },
  dayHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dayTitle: { flexShrink: 1, fontFamily: fonts.displayHeavy, fontSize: 19 },
  taskCount: { fontFamily: fonts.bodySemibold, fontSize: 13 },
  separator: { height: 10 },
});
