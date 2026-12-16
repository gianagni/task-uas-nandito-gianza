import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useBottomTabBarHeight } from 'expo-router/js-tabs';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChoicePill, priorities, statuses, TaskStatusSheet, TicketCard } from '../../components/TaskUI';
import { EmptyState, ErrorState, Skeleton, TabScreenHeader } from '../../components/UI';
import { fonts, radius } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { filterTasks, useTasks, type TaskWithCategory } from '../../hooks/useTasks';
import type { Priority, TaskStatus } from '../../types';

export default function TaskListScreen() {
  const router = useRouter();
  const paddingBottom = useBottomTabBarHeight() + 16 + 56 + 16;
  const { colors, resolvedMode } = useTheme();
  const { tasks, status, reload, changeStatus } = useTasks();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | Priority>('all');
  const [order, setOrder] = useState<'soonest' | 'latest'>('soonest');
  const [editingStatus, setEditingStatus] = useState<TaskWithCategory | null>(null);
  const filtered = useMemo(
    () => filterTasks(tasks, search, statusFilter, priorityFilter, order),
    [tasks, search, statusFilter, priorityFilter, order],
  );
  const addTask = () => router.push('/task-form');
  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setPriorityFilter('all');
  };

  const filters = (
    <View style={styles.filters}>
      <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
        <Ionicons accessible={false} name="search" size={20} color={colors.ink} />
        <TextInput
          accessibilityLabel="Search by title"
          placeholder="Search by title"
          placeholderTextColor={colors.muted}
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardAppearance={resolvedMode}
          returnKeyType="search"
          clearButtonMode="while-editing"
          style={[styles.searchInput, { color: colors.ink }]}
        />
      </View>
      <View style={styles.filterGroup}>
        <Text style={[styles.label, { color: colors.ink }]}>Status</Text>
        <View style={styles.pills}>
          <ChoicePill label="All" selected={statusFilter === 'all'} onPress={() => setStatusFilter('all')} />
          {statuses.map(({ value, label }) => (
            <ChoicePill key={value} label={label} selected={statusFilter === value} onPress={() => setStatusFilter(value)} />
          ))}
        </View>
      </View>
      <View style={styles.filterGroup}>
        <Text style={[styles.label, { color: colors.ink }]}>Priority</Text>
        <View style={styles.pills}>
          <ChoicePill label="All" selected={priorityFilter === 'all'} onPress={() => setPriorityFilter('all')} />
          {priorities.map(({ value, label, icon }) => (
            <ChoicePill key={value} label={label} icon={icon} selected={priorityFilter === value} onPress={() => setPriorityFilter(value)} />
          ))}
        </View>
      </View>
      <View style={styles.sort}>
        <ChoicePill
          icon={order === 'soonest' ? 'arrow-up-outline' : 'arrow-down-outline'}
          label={order === 'soonest' ? 'Deadline: Soonest first' : 'Deadline: Latest first'}
          onPress={() => setOrder(order === 'soonest' ? 'latest' : 'soonest')}
        />
      </View>
    </View>
  );

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: colors.bg }]}>
      <View style={styles.content}>
        <TabScreenHeader title="Tasks" />
        <FlatList
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom }}
          data={status === 'error' ? [] : filtered}
          keyExtractor={(task) => task.id}
          ListHeaderComponent={filters}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            status === 'loading' ? <Skeleton label="Loading tasks" /> :
            status === 'error' ? <ErrorState title="Couldn’t load tasks" onRetry={reload} /> :
            tasks.length ? (
              <EmptyState title="No matching tasks" description="Try a different title or clear your filters." action={{ label: 'Clear Filters', onPress: clearFilters }} />
            ) : (
              <EmptyState title="No tasks yet" description="Create a task to start planning your day." action={{ label: 'Create Task', onPress: addTask }} />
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
          onChange={(next) => changeStatus(editingStatus.id, next)}
          onClose={() => setEditingStatus(null)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20 },
  content: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  filters: { gap: 10, paddingBottom: 16 },
  search: { minHeight: 48, paddingHorizontal: 13, borderWidth: 1, borderRadius: radius.input, gap: 8, flexDirection: 'row', alignItems: 'center' },
  searchInput: { flex: 1, minHeight: 46, fontFamily: fonts.body, fontSize: 16 },
  filterGroup: { gap: 5 },
  label: { fontFamily: fonts.bodyBold, fontSize: 13 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sort: { alignItems: 'flex-start' },
  separator: { height: 10 },
});
