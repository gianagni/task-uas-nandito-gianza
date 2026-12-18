import Ionicons from '@expo/vector-icons/Ionicons';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useRef, useState } from 'react';
import {
  Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { fonts, radius } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { mergeLocalDeadline, toLocalDateInput, toLocalTimeInput } from '../lib/date';
import type { TaskDraft } from '../hooks/useTasks';
import type { Category, Priority, Task, TaskStatus } from '../types';
import { ChoicePill, priorities, statuses, TaskHeader } from './TaskUI';
import { ActionButton, ErrorState, FloatingInput, FormScrollView, Skeleton } from './UI';

type PickerMode = 'date' | 'time';

function DeadlinePicker({
  mode, value, disabled, onSelect,
}: { mode: PickerMode; value: Date; disabled: boolean; onSelect: (value: Date) => void }) {
  const { colors, resolvedMode } = useTheme();
  const label = mode === 'date' ? 'Due date' : 'Due time';
  const text = mode === 'date' ? toLocalDateInput(value.toISOString()) : toLocalTimeInput(value.toISOString());

  return (
    <View style={[styles.dateField, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
      <Text style={[styles.label, { color: colors.muted }]}>{label}</Text>
      {Platform.OS === 'android' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label + ', ' + text}
          disabled={disabled}
          onPress={() => DateTimePickerAndroid.open({
            value, mode, is24Hour: true, onValueChange: (_, date) => onSelect(date),
          })}
          style={styles.dateButton}
        >
          <Text style={[styles.fieldValue, { color: colors.ink }]}>{text}</Text>
          <Ionicons accessible={false} name={mode === 'date' ? 'calendar-outline' : 'time-outline'} size={19} color={colors.ink} />
        </Pressable>
      ) : (
        <DateTimePicker
          accessibilityLabel={label}
          style={styles.nativeDatePicker}
          value={value}
          mode={mode}
          display="compact"
          themeVariant={resolvedMode}
          disabled={disabled}
          onValueChange={(_, date) => onSelect(date)}
        />
      )}
    </View>
  );
}

function WebDeadlineInput({
  value, disabled, error, onChange,
}: { value: Date; disabled: boolean; error: string; onChange: (value: Date | null) => void }) {
  const { colors, resolvedMode } = useTheme();
  const [input, setInput] = useState(() => {
    const iso = value.toISOString();
    return toLocalDateInput(iso) + 'T' + toLocalTimeInput(iso);
  });

  return (
    <label style={{
      display: 'flex', flexDirection: 'column', gap: 4, padding: 9,
      border: '1px solid ' + (error ? colors.danger : colors.divider), borderRadius: radius.input,
      backgroundColor: colors.surface, color: colors.muted, fontFamily: fonts.bodyMedium, fontSize: 12,
    }}>
      Due date and time
      <input
        type="datetime-local"
        required
        disabled={disabled}
        aria-invalid={!!error}
        value={input}
        style={{
          minHeight: 44, minWidth: 0, backgroundColor: colors.surface, color: colors.ink,
          colorScheme: resolvedMode, fontFamily: fonts.bodySemibold, fontSize: 14,
        }}
        onChange={(event) => {
          const nextInput = event.currentTarget.value;
          setInput(nextInput);
          const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(nextInput);
          const next = new Date(nextInput);
          if (!match || !Number.isFinite(next.getTime())) {
            onChange(null);
            return;
          }
          const iso = next.toISOString();
          onChange(toLocalDateInput(iso) === match[1] && toLocalTimeInput(iso) === match[2] ? next : null);
        }}
      />
    </label>
  );
}

export default function TaskEditor({
  task, categories, categoryStatus, reloadCategories, onCategories, onClose, onSaved, onSave,
}: {
  task?: Task;
  categories: readonly Category[];
  categoryStatus: 'loading' | 'ready' | 'error';
  reloadCategories: () => void;
  onCategories: () => void;
  onClose: () => void;
  onSaved: (id: string) => void;
  onSave: (draft: TaskDraft, id?: string) => Promise<string>;
}) {
  const { colors } = useTheme();
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [categoryId, setCategoryId] = useState(task?.categoryId ?? '');
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'medium');
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? 'todo');
  const [deadline, setDeadline] = useState(() => {
    const fallback = new Date(Date.now() + 3 * 60 * 60 * 1000);
    fallback.setSeconds(0, 0);
    const existing = task ? new Date(task.deadline) : fallback;
    return Number.isFinite(existing.getTime()) ? existing : fallback;
  });
  const [titleError, setTitleError] = useState('');
  const [deadlineError, setDeadlineError] = useState('');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const selectedCategory = categoryId ? categories.find((category) => category.id === categoryId) : categories[0];

  function changeDeadline(mode: PickerMode, value: Date) {
    const next = mergeLocalDeadline(deadline, value, mode);
    if (!next) {
      setDeadlineError('Choose a valid local date and time.');
      return;
    }
    setDeadlineError('');
    setDeadline(next);
  }

  async function submit() {
    if (saving.current) return;
    const validTitle = !!title.trim();
    setTitleError(validTitle ? '' : 'Enter a task title.');
    if (!validTitle || !selectedCategory || categoryStatus !== 'ready' || deadlineError) return;

    saving.current = true;
    setBusy(true);
    setFormError('');
    Keyboard.dismiss();
    try {
      const id = await onSave({
        title,
        description,
        priority,
        status,
        categoryId: selectedCategory.id,
        deadline: deadline.toISOString(),
      }, task?.id);
      onSaved(id);
    } catch (failure) {
      setFormError(failure instanceof Error ? failure.message : 'Couldn’t save the task. Try again.');
      reloadCategories();
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <View style={styles.editor}>
      <TaskHeader title={task ? 'Edit Task' : 'Create Task'} closeIcon="close" onClose={() => { if (!saving.current) onClose(); }} />
      <FormScrollView contentContainerStyle={styles.fields}>
        <FloatingInput
          label="Title"
          value={title}
          onChangeText={(value) => { setTitle(value); setTitleError(''); }}
          error={titleError}
          placeholder="What needs to be done?"
          editable={!busy}
        />
        <FloatingInput
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder="Add details"
          multiline
          style={styles.description}
          editable={!busy}
        />

        <View style={styles.group}>
          <Text accessibilityRole="header" style={[styles.groupTitle, { color: colors.ink }]}>Category</Text>
          {categoryStatus === 'loading' && <Skeleton label="Loading categories" rows={1} />}
          {categoryStatus === 'error' && <ErrorState title="Couldn’t load categories" onRetry={reloadCategories} />}
          {categoryStatus === 'ready' && (categories.length ? (
            <>
              <ScrollView horizontal keyboardShouldPersistTaps="handled" contentContainerStyle={styles.choices}>
                {categories.map((category) => (
                  <ChoicePill
                    key={category.id}
                    label={category.name}
                    selected={category.id === selectedCategory?.id}
                    onPress={() => { setCategoryId(category.id); setFormError(''); }}
                    disabled={busy}
                  />
                ))}
              </ScrollView>
              {!selectedCategory && <Text accessibilityRole="alert" style={[styles.note, { color: colors.ink }]}>Choose an available category.</Text>}
            </>
          ) : (
            <>
              <Text style={[styles.note, { color: colors.muted }]}>Create a category before saving a task.</Text>
              <ActionButton label="Open Categories" tone="secondary" onPress={onCategories} disabled={busy} />
            </>
          ))}
        </View>

        <View style={styles.group}>
          <Text accessibilityRole="header" style={[styles.groupTitle, { color: colors.ink }]}>Priority</Text>
          <View style={styles.choices}>
            {priorities.map(({ value, label, icon }) => (
              <ChoicePill key={value} label={label} icon={icon} selected={priority === value} disabled={busy} onPress={() => setPriority(value)} />
            ))}
          </View>
        </View>

        <View style={styles.group}>
          <Text accessibilityRole="header" style={[styles.groupTitle, { color: colors.ink }]}>Deadline</Text>
          {Platform.OS === 'web' ? (
            <WebDeadlineInput value={deadline} disabled={busy} error={deadlineError} onChange={(value) => {
              setDeadlineError(value ? '' : 'Choose a valid local date and time.');
              if (value) setDeadline(value);
            }} />
          ) : (
            <View style={styles.dates}>
              <DeadlinePicker mode="date" value={deadline} disabled={busy} onSelect={(value) => changeDeadline('date', value)} />
              <DeadlinePicker mode="time" value={deadline} disabled={busy} onSelect={(value) => changeDeadline('time', value)} />
            </View>
          )}
          {!!deadlineError && <Text accessibilityRole="alert" style={[styles.note, { color: colors.ink }]}>{deadlineError}</Text>}
        </View>

        <View style={styles.group}>
          <Text accessibilityRole="header" style={[styles.groupTitle, { color: colors.ink }]}>Status</Text>
          <View style={styles.choices}>
            {statuses.map(({ value, label }) => (
              <ChoicePill key={value} label={label} selected={status === value} disabled={busy} onPress={() => setStatus(value)} />
            ))}
          </View>
        </View>

        {!!formError && (
          <Text accessibilityRole="alert" style={[styles.error, { borderColor: colors.danger, color: colors.ink }]}>
            {formError}
          </Text>
        )}
        <ActionButton
          label={task ? 'Save Changes' : 'Create Task'}
          onPress={submit}
          busy={busy}
          disabled={!selectedCategory || categoryStatus !== 'ready' || !!deadlineError}
        />
      </FormScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  editor: { flex: 1 },
  fields: { paddingBottom: 24, gap: 15 },
  description: { minHeight: 68, textAlignVertical: 'top' },
  group: { gap: 7 },
  groupTitle: { fontFamily: fonts.bodyBold, fontSize: 15 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dates: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dateField: { flex: 1, minWidth: 125, gap: 4, borderWidth: 1, borderRadius: radius.input, padding: 9 },
  dateButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
  nativeDatePicker: { minHeight: 44 },
  fieldValue: { fontFamily: fonts.bodySemibold, fontSize: 14 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 12 },
  note: { fontFamily: fonts.body, fontSize: 14 },
  error: { borderWidth: 1, borderRadius: radius.input, padding: 12, fontFamily: fonts.body, fontSize: 14 },
});
