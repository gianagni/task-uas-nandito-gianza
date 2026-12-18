import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { categoryForeground, duration, fonts, radius } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { formatShortDate, formatTime } from '../lib/date';
import type { TaskWithCategory } from '../hooks/useTasks';
import type { Priority, TaskStatus } from '../types';
import { CategoryIcon } from './Icons';
import { useMotionEnabled, usePressFeedback } from './Motion';
import { BottomSheet } from './UI';

type Glyph = ComponentProps<typeof Ionicons>['name'];

export const statuses = [
  { value: 'todo', label: 'Todo', icon: 'ellipse-outline' },
  { value: 'in_progress', label: 'In Progress', icon: 'time-outline' },
  { value: 'done', label: 'Done', icon: 'checkmark-circle-outline' },
] as const satisfies readonly { value: TaskStatus; label: string; icon: Glyph }[];

export const priorities = [
  { value: 'high', label: 'High', icon: 'flame-outline' },
  { value: 'medium', label: 'Medium', icon: 'stats-chart-outline' },
  { value: 'low', label: 'Low', icon: 'leaf-outline' },
] as const satisfies readonly { value: Priority; label: string; icon: Glyph }[];

export function TaskHeader({
  title, onClose, closeIcon = 'arrow-back', action,
}: {
  title: string;
  onClose: () => void;
  closeIcon?: 'arrow-back' | 'close';
  action?: { icon: Glyph; label: string; onPress: () => void };
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={closeIcon === 'close' ? 'Close' : 'Back'}
        onPress={onClose}
        style={[styles.headerButton, { backgroundColor: colors.surface, borderColor: colors.divider }]}
      >
        <Ionicons accessible={false} name={closeIcon} size={21} color={colors.ink} />
      </Pressable>
      <Text accessibilityRole="header" style={[styles.headerTitle, { color: colors.ink }]}>{title}</Text>
      {action ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action.label}
          onPress={action.onPress}
          style={[styles.headerButton, { backgroundColor: colors.orange, borderColor: colors.orange }]}
        >
          <Ionicons accessible={false} name={action.icon} size={23} color={colors.onLime} />
        </Pressable>
      ) : <View style={styles.headerButton} />}
    </View>
  );
}

export function ChoicePill({
  label, onPress, selected, icon, disabled,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
  icon?: Glyph;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const ink = selected ? colors.onLime : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.choice, { backgroundColor: selected ? colors.lime : colors.surface, borderColor: selected ? colors.lime : colors.divider }]}
    >
      {icon && <Ionicons accessible={false} name={icon} size={16} color={ink} />}
      <Text style={[styles.pillText, { color: ink }]}>{label}</Text>
    </Pressable>
  );
}

export function PriorityPill({ priority }: { priority: Priority }) {
  const { colors } = useTheme();
  const item = priorities.find(({ value }) => value === priority)!;
  const bg = priority === 'high' ? colors.orange : priority === 'low' ? colors.lime : colors.surfaceMuted;
  const ink = priority === 'medium' ? colors.ink : colors.onLime;
  return (
    <View accessible accessibilityLabel={item.label + ' priority'} style={[styles.badge, { backgroundColor: bg }]}>
      <Ionicons accessible={false} name={item.icon} size={15} color={ink} />
      <Text style={[styles.pillText, { color: ink }]}>{item.label}</Text>
    </View>
  );
}

export function StatusPill({
  status, onPress, label,
}: { status: TaskStatus; onPress?: () => void; label?: string }) {
  const { colors } = useTheme();
  const item = statuses.find(({ value }) => value === status)!;
  const ink = status === 'done' ? colors.onLime : colors.ink;
  const tint = { backgroundColor: status === 'done' ? colors.lime : colors.surfaceMuted, borderColor: colors.divider };
  const badge = (
    <>
      <Ionicons accessible={false} name={item.icon} size={16} color={ink} />
      <Text style={[styles.pillText, { color: ink }]}>{item.label}</Text>
    </>
  );
  if (!onPress) return <View style={[styles.badge, tint]}>{badge}</View>;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ? item.label + '. Change status for ' + label : item.label + '. Change status'}
      accessibilityHint="Opens status options"
      onPress={onPress}
      style={[styles.choice, tint]}
    >
      {badge}
      <Ionicons accessible={false} name="chevron-down" size={14} color={ink} />
    </Pressable>
  );
}

export function TicketCard({
  task, onOpen, onStatusPress,
}: { task: TaskWithCategory; onOpen: () => void; onStatusPress?: () => void }) {
  const { colors } = useTheme();
  const { opacity, onPressIn, onPressOut } = usePressFeedback();
  const motionEnabled = useMotionEnabled();
  const statusFade = useRef(new Animated.Value(1)).current;
  const previousStatus = useRef(task.status);
  const category = task.category;

  useEffect(() => {
    const changed = previousStatus.current !== task.status;
    previousStatus.current = task.status;
    if (!motionEnabled) {
      statusFade.setValue(1);
      return;
    }
    if (!changed) return;

    statusFade.setValue(0.72);
    const animation = Animated.timing(statusFade, {
      toValue: 1, duration: duration.base, useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [motionEnabled, statusFade, task.status]);

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
      <Pressable accessibilityRole="button" onPress={onOpen} onPressIn={onPressIn} onPressOut={onPressOut}>
        <Animated.View style={[styles.cardTop, { opacity }]}>
          <View style={[styles.categoryIcon, { backgroundColor: category?.color ?? colors.surfaceMuted }]}>
            <CategoryIcon icon={category?.icon ?? 'briefcase'} color={category ? categoryForeground(category.color) : colors.ink} />
          </View>
          <View style={styles.cardCopy}>
            <Text style={[styles.taskTitle, { color: colors.ink }]}>{task.title}</Text>
            {category && <Text style={[styles.meta, { color: colors.muted }]}>{category.name}</Text>}
          </View>
          <Ionicons accessible={false} name="chevron-forward" size={18} color={colors.ink} />
        </Animated.View>
      </Pressable>
      <View style={[styles.cardFooter, { borderTopColor: colors.divider }]}>
        <View style={styles.cardFacts}>
          <PriorityPill priority={task.priority} />
          <Text style={[styles.meta, { color: colors.muted }]}>{formatShortDate(task.deadline)} · {formatTime(task.deadline)}</Text>
        </View>
        <Animated.View style={{ opacity: statusFade }}>
          <StatusPill status={task.status} onPress={onStatusPress} label={task.title} />
        </Animated.View>
      </View>
    </View>
  );
}

export function TaskStatusSheet({
  task, onClose, onChange,
}: {
  task: TaskWithCategory;
  onClose: () => void;
  onChange: (status: TaskStatus) => Promise<void>;
}) {
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const saving = useRef(false);

  async function change(status: TaskStatus) {
    if (saving.current) return;
    if (task.status === status) {
      onClose();
      return;
    }
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      await onChange(status);
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Couldn’t update the status. Try again.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <BottomSheet title="Change Status" onClose={onClose} busy={busy}>
      <View style={styles.options}>
        {statuses.map(({ value, label, icon }) => (
          <ChoicePill key={value} label={label} icon={icon} selected={value === task.status} disabled={busy} onPress={() => change(value)} />
        ))}
      </View>
      {!!error && <Text accessibilityRole="alert" style={[styles.meta, { color: colors.ink }]}>{error}</Text>}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { minHeight: 70, paddingVertical: 10, gap: 10, flexDirection: 'row', alignItems: 'center' },
  headerButton: { width: 48, height: 48, borderRadius: radius.pill, borderWidth: 1, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: fonts.displayHeavy, fontSize: 20 },
  choice: { flexDirection: 'row', gap: 5, minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 11, borderRadius: radius.pill, borderWidth: 1 },
  badge: { alignSelf: 'flex-start', flexDirection: 'row', gap: 5, alignItems: 'center', paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.pill },
  pillText: { fontFamily: fonts.bodySemibold, fontSize: 13 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { padding: 12, borderWidth: 1, borderRadius: radius.card, gap: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  categoryIcon: { width: 44, height: 44, borderRadius: radius.input, justifyContent: 'center', alignItems: 'center' },
  cardCopy: { flex: 1, gap: 3 },
  taskTitle: { fontFamily: fonts.displayBold, fontSize: 17 },
  meta: { fontFamily: fonts.body, fontSize: 13 },
  cardFooter: { borderTopWidth: 1, paddingTop: 10, flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap' },
  cardFacts: { flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap', flexShrink: 1 },
});
