import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ScrollViewProps,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { fonts, radius } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { usePressFeedback } from './Motion';

export function FormScrollView(props: ScrollViewProps) {
  const { resolvedMode } = useTheme();
  return (
    <ScrollView
      {...props}
      automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
      automaticallyAdjustContentInsets={false}
      contentInsetAdjustmentBehavior="never"
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      keyboardShouldPersistTaps="handled"
      indicatorStyle={resolvedMode === 'dark' ? 'white' : 'black'}
    />
  );
}

export function TabScreenHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.tabHeader}>
      <Text accessibilityRole="header" style={[styles.tabTitle, { color: colors.ink }]}>{title}</Text>
      {actions}
    </View>
  );
}

export function ActionButton({
  label, onPress, busy = false, disabled = false, tone = 'primary',
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  tone?: 'primary' | 'secondary' | 'danger';
}) {
  const { colors } = useTheme();
  const { opacity, onPressIn, onPressOut } = usePressFeedback();
  const palette = {
    primary: { background: colors.ink, text: colors.inkInverse },
    secondary: { background: colors.surfaceMuted, text: colors.ink },
    danger: { background: colors.danger, text: colors.onLime },
  }[tone];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy || disabled, busy }}
      disabled={busy || disabled}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={[
        styles.button,
        { backgroundColor: palette.background, opacity: busy || disabled ? 0.76 : 1 },
      ]}
    >
      <Animated.View style={[styles.buttonContent, { opacity }]}>
        {busy && <ActivityIndicator color={palette.text} />}
        <Text style={[styles.buttonLabel, { color: palette.text }]}>{label}</Text>
      </Animated.View>
    </Pressable>
  );
}

export function FloatingInput({ label, error, ...input }: TextInputProps & { label: string; error?: string }) {
  const { colors, resolvedMode } = useTheme();
  const [focused, setFocused] = useState(false);
  const border = error ? colors.danger : focused ? colors.ink : colors.divider;

  return (
    <View style={styles.field}>
      <View style={[styles.fieldBox, { backgroundColor: colors.surface, borderColor: border }]}>
        <Text style={[styles.fieldLabel, { color: colors.muted }]}>{label}</Text>
        <TextInput
          {...input}
          accessibilityLabel={label}
          accessibilityHint={error}
          keyboardAppearance={resolvedMode}
          onFocus={(event) => { setFocused(true); input.onFocus?.(event); }}
          onBlur={(event) => { setFocused(false); input.onBlur?.(event); }}
          placeholderTextColor={colors.muted}
          style={[styles.input, { color: colors.ink }, input.style]}
        />
      </View>
      {!!error && <Text accessibilityRole="alert" style={[styles.fieldError, { color: colors.ink }]}>{error}</Text>}
    </View>
  );
}

export function BottomSheet({
  title, children, onClose, busy = false,
}: { title: string; children: ReactNode; onClose: () => void; busy?: boolean }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const requestClose = () => { if (!busy) onClose(); };

  return (
    <Modal transparent animationType="none" onRequestClose={requestClose}>
      <KeyboardAvoidingView style={[styles.modal, { paddingTop: insets.top }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          onPress={requestClose}
          disabled={busy}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
        />
        <SafeAreaView
          edges={['bottom', 'left', 'right']}
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: colors.bg }]}
        >
          <View style={styles.sheetHeader}>
            <Text accessibilityRole="header" style={[styles.sheetTitle, { color: colors.ink }]}>{title}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              disabled={busy}
              onPress={requestClose}
              style={[styles.close, { backgroundColor: colors.surfaceMuted }]}
            >
              <Ionicons accessible={false} name="close" size={22} color={colors.ink} />
            </Pressable>
          </View>
          <ScrollView
            style={styles.sheetScroll}
            contentContainerStyle={styles.sheetBody}
            contentInsetAdjustmentBehavior="never"
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function ConfirmDialog({
  title, message, confirmLabel, onConfirm, onCancel, busy, error,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
  error?: string;
}) {
  const { colors } = useTheme();
  return (
    <BottomSheet title={title} onClose={onCancel} busy={busy}>
      <Text style={[styles.description, { color: colors.muted }]}>{message}</Text>
      {!!error && (
        <Text accessibilityRole="alert" style={[styles.error, { borderColor: colors.danger, color: colors.ink }]}>
          {error}
        </Text>
      )}
      <ActionButton label={confirmLabel} onPress={onConfirm} tone="danger" busy={busy} />
      <ActionButton label="Cancel" onPress={onCancel} tone="secondary" disabled={busy} />
    </BottomSheet>
  );
}

export function Skeleton({ label, rows = 3 }: { label: string; rows?: number }) {
  const { colors } = useTheme();
  return (
    <View accessible accessibilityLabel={label} accessibilityState={{ busy: true }} style={styles.skeletonList}>
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={[styles.skeletonCard, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
          <View style={[styles.skeletonIcon, { backgroundColor: colors.surfaceMuted }]} />
          <View style={styles.skeletonText}>
            <View style={[styles.skeletonLine, { backgroundColor: colors.surfaceMuted }]} />
            <View style={[styles.skeletonLine, styles.skeletonShort, { backgroundColor: colors.surfaceMuted }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function EmptyState({
  title, description, illustration, action,
}: {
  title: string;
  description: string;
  illustration?: ReactNode;
  action?: { label: string; onPress: () => void };
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stateCard, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
      {illustration}
      <Text accessibilityRole="header" style={[styles.stateTitle, { color: colors.ink }]}>{title}</Text>
      <Text style={[styles.stateDescription, { color: colors.muted }]}>{description}</Text>
      {action && <ActionButton {...action} />}
    </View>
  );
}

export function ErrorState({ title, onRetry }: { title: string; onRetry: () => void }) {
  const { colors } = useTheme();
  return (
    <EmptyState
      title={title}
      description="Try again to reload the screen."
      illustration={<Ionicons accessible={false} name="alert-circle-outline" size={40} color={colors.ink} />}
      action={{ label: 'Retry', onPress: onRetry }}
    />
  );
}

const styles = StyleSheet.create({
  tabHeader: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 6 },
  tabTitle: { flex: 1, fontFamily: fonts.displayHeavy, fontSize: 28, letterSpacing: -0.4 },
  button: {
    minHeight: 50, borderRadius: radius.pill, paddingHorizontal: 18, justifyContent: 'center',
  },
  buttonContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  buttonLabel: { flexShrink: 1, fontFamily: fonts.displayBold, fontSize: 15, textAlign: 'center' },
  field: { gap: 5 },
  fieldBox: { minHeight: 60, borderWidth: 1, borderRadius: radius.input, paddingHorizontal: 14, paddingTop: 9, paddingBottom: 6 },
  fieldLabel: { fontFamily: fonts.bodySemibold, fontSize: 12 },
  input: { minHeight: 34, fontFamily: fonts.body, fontSize: 16, paddingVertical: 2 },
  fieldError: { marginLeft: 6, fontFamily: fonts.bodySemibold, fontSize: 13 },
  modal: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: 520, maxHeight: '90%', borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 22, paddingTop: 12 },
  sheetTitle: { flex: 1, fontFamily: fonts.displayHeavy, fontSize: 22 },
  close: { width: 48, height: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  sheetScroll: { flexGrow: 0, flexShrink: 1 },
  sheetBody: { paddingHorizontal: 22, paddingTop: 14, paddingBottom: 16, gap: 14 },
  description: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  error: { borderWidth: 1, borderRadius: radius.input, padding: 12, fontFamily: fonts.body, fontSize: 14 },
  skeletonList: { gap: 10 },
  skeletonCard: {
    minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 13,
    borderWidth: 1, borderRadius: radius.card, paddingHorizontal: 13,
  },
  skeletonIcon: { width: 48, height: 48, borderRadius: radius.input },
  skeletonText: { gap: 8, flex: 1 },
  skeletonLine: { width: '62%', height: 11, borderRadius: radius.pill },
  skeletonShort: { width: '32%', height: 8 },
  stateCard: { alignItems: 'center', gap: 10, padding: 20, borderWidth: 1, borderRadius: radius.card },
  stateTitle: { fontFamily: fonts.displayHeavy, fontSize: 18, textAlign: 'center' },
  stateDescription: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, textAlign: 'center' },
});
