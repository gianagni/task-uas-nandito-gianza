import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { categoryColors, categoryForeground, fonts, radius } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import type { CategoryDraft } from '../hooks/useCategories';
import { categoryIcons, type Category } from '../types';
import { CategoryIcon } from './Icons';
import { ActionButton, BottomSheet, FloatingInput } from './UI';

const colorLabels: Record<(typeof categoryColors)[number], string> = {
  [categoryColors[0]]: 'Orange',
  [categoryColors[1]]: 'Lime',
  [categoryColors[2]]: 'Blue',
  [categoryColors[3]]: 'Gold',
  [categoryColors[4]]: 'Red',
  [categoryColors[5]]: 'Purple',
  [categoryColors[6]]: 'Green',
  [categoryColors[7]]: 'Black',
};

export default function CategoryEditor({
  category, onClose, onSave,
}: {
  category?: Category;
  onClose: () => void;
  onSave: (draft: CategoryDraft, id?: string) => Promise<void>;
}) {
  const { colors } = useTheme();
  const [draft, setDraft] = useState<CategoryDraft>({
    name: category?.name ?? '',
    color: category?.color ?? categoryColors[0],
    icon: category?.icon ?? 'briefcase',
  });
  const [nameError, setNameError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);

  async function save() {
    if (submitting.current) return;
    if (!draft.name.trim()) {
      setNameError('Enter a category name.');
      return;
    }

    submitting.current = true;
    setBusy(true);
    setSaveError('');
    Keyboard.dismiss();
    try {
      await onSave(draft, category?.id);
      onClose();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Couldn’t save the category. Try again.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <BottomSheet title={category ? 'Edit Category' : 'Add Category'} onClose={onClose} busy={busy}>
      <FloatingInput
        label="Category name"
        value={draft.name}
        placeholder="e.g., Fitness"
        error={nameError}
        autoCapitalize="sentences"
        returnKeyType="done"
        editable={!busy}
        onChangeText={(name) => {
          setDraft((previous) => ({ ...previous, name }));
          setNameError('');
          setSaveError('');
        }}
      />
      <View style={styles.section}>
        <Text accessibilityRole="header" style={[styles.label, { color: colors.ink }]}>Color</Text>
        <View style={styles.choices}>
          {categoryColors.map((color) => {
            const selected = color === draft.color;
            return (
              <Pressable
                key={color}
                accessibilityRole="button"
                accessibilityLabel={colorLabels[color]}
                accessibilityState={{ selected, disabled: busy }}
                disabled={busy}
                onPress={() => setDraft((previous) => ({ ...previous, color }))}
                style={[styles.choice, { borderColor: selected ? colors.ink : colors.divider }]}
              >
                <View style={[styles.swatch, { backgroundColor: color }]}>
                  {selected && (
                    <Ionicons
                      accessible={false}
                      name="checkmark"
                      size={22}
                      color={categoryForeground(color)}
                    />
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={[styles.label, { color: colors.ink }]}>Icon</Text>
        <View style={styles.choices}>
          {categoryIcons.map((icon) => {
            const selected = icon === draft.icon;
            return (
              <Pressable
                key={icon}
                accessibilityRole="button"
                accessibilityLabel={icon}
                accessibilityState={{ selected, disabled: busy }}
                disabled={busy}
                onPress={() => setDraft((previous) => ({ ...previous, icon }))}
                style={[
                  styles.choice,
                  {
                    backgroundColor: selected ? colors.orange : colors.surface,
                    borderColor: selected ? colors.ink : colors.divider,
                  },
                ]}
              >
                <CategoryIcon icon={icon} color={selected ? colors.onLime : colors.ink} />
              </Pressable>
            );
          })}
        </View>
      </View>
      {!!saveError && (
        <Text accessibilityRole="alert" style={[styles.error, { borderColor: colors.danger, color: colors.ink }]}>
          {saveError}
        </Text>
      )}
      <ActionButton label={category ? 'Save Changes' : 'Save Category'} onPress={save} busy={busy} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  label: { fontFamily: fonts.bodyBold, fontSize: 14 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  choice: {
    width: '23.5%', minHeight: 48, borderWidth: 1, borderRadius: radius.input,
    alignItems: 'center', justifyContent: 'center',
  },
  swatch: { width: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  error: { borderWidth: 1, borderRadius: radius.input, padding: 12, fontFamily: fonts.body, fontSize: 14 },
});
