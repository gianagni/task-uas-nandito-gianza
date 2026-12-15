import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TaskFlowMark } from '../components/Illustrations';
import { ChoicePill, TaskHeader } from '../components/TaskUI';
import { ActionButton, ConfirmDialog, FloatingInput, FormScrollView } from '../components/UI';
import { fonts, radius } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import type { ThemeMode } from '../types';

const themeChoices = [
  { value: 'light', label: 'Light', icon: 'sunny-outline' },
  { value: 'dark', label: 'Dark', icon: 'moon-outline' },
  { value: 'system', label: 'System', icon: 'desktop-outline' },
] as const;

type Passwords = { current: string; next: string; confirmation: string };
type Feedback = { message: string; error?: boolean };
type Operation = 'theme' | 'password' | 'logout';
const emptyPasswords: Passwords = { current: '', next: '', confirmation: '' };

export default function SettingsScreen() {
  const router = useRouter();
  const { client, session } = useAuth();
  const { colors, mode, setMode } = useTheme();
  const [passwords, setPasswords] = useState(emptyPasswords);
  const [fieldErrors, setFieldErrors] = useState<Partial<Passwords>>({});
  const [passwordFeedback, setPasswordFeedback] = useState<Feedback | null>(null);
  const [themeError, setThemeError] = useState('');
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const [busy, setBusy] = useState<Operation | null>(null);
  const pending = useRef(false);

  function back() {
    if (pending.current) return;
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/profile');
  }

  function changeField(field: keyof Passwords, value: string) {
    setPasswords((previous) => ({ ...previous, [field]: value }));
    setFieldErrors((previous) => ({
      ...previous,
      [field]: undefined,
      ...(field === 'next' ? { confirmation: undefined } : {}),
    }));
    setPasswordFeedback(null);
  }

  async function changeTheme(value: ThemeMode) {
    if (pending.current || value === mode) return;
    pending.current = true;
    setBusy('theme');
    setThemeError('');
    try {
      await setMode(value);
    } catch {
      setThemeError('Couldn’t save your theme. Try again.');
    } finally {
      pending.current = false;
      setBusy(null);
    }
  }

  async function changePassword() {
    if (pending.current) return;
    const errors: Partial<Passwords> = {};
    if (!passwords.current) errors.current = 'Enter your current password.';
    if (passwords.next.length < 6) errors.next = 'Use at least 6 characters.';
    if (passwords.confirmation !== passwords.next) errors.confirmation = 'Passwords do not match.';
    setFieldErrors(errors);
    setPasswordFeedback(null);
    if (Object.keys(errors).length) return;

    const user = session?.user;
    if (!client || !user?.email) {
      setPasswordFeedback({ message: 'Sign in with your email to change your password.', error: true });
      return;
    }
    pending.current = true;
    setBusy('password');
    Keyboard.dismiss();

    try {
      const verified = await client.auth.signInWithPassword({ email: user.email, password: passwords.current });
      if (verified.error?.code === 'invalid_credentials') {
        setFieldErrors({ current: 'Current password is incorrect.' });
        return;
      }
      if (verified.error || !verified.data.session || verified.data.user?.id !== user.id) {
        setPasswordFeedback({ message: 'Couldn’t verify your current password. Try again.', error: true });
        return;
      }
      const { error } = await client.auth.updateUser({ password: passwords.next });
      if (error) {
        const message = error.code === 'same_password' || error.code === 'weak_password'
          ? error.message : 'Couldn’t change your password. Try again.';
        setPasswordFeedback({ message, error: true });
        return;
      }
      setPasswords(emptyPasswords);
      setPasswordFeedback({ message: 'Password changed.' });
    } catch {
      setPasswordFeedback({ message: 'Couldn’t change your password. Try again.', error: true });
    } finally {
      pending.current = false;
      setBusy(null);
    }
  }

  async function logout() {
    if (pending.current || !client) return;
    pending.current = true;
    setBusy('logout');
    setLogoutError('');
    try {
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) setLogoutError('Couldn’t log out. Try again.');
    } catch {
      setLogoutError('Couldn’t log out. Try again.');
    } finally {
      pending.current = false;
      setBusy(null);
    }
  }

  const panel = [styles.panel, { backgroundColor: colors.surface, borderColor: colors.divider }];
  const appName = Constants.expoConfig?.name ?? 'TaskFlow';
  const appVersion = Constants.expoConfig?.version;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]}>
      <View style={styles.content}>
        <TaskHeader title="Settings" onClose={back} />
        <FormScrollView contentContainerStyle={styles.scroll}>
          <View style={panel}>
            <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.ink }]}>Theme</Text>
            <View style={styles.choices}>
              {themeChoices.map(({ value, label, icon }) => (
                <ChoicePill key={value} label={label} icon={icon} selected={value === mode} disabled={busy !== null} onPress={() => changeTheme(value)} />
              ))}
            </View>
            {!!themeError && <Text accessibilityRole="alert" style={[styles.feedback, { color: colors.ink }]}>{themeError}</Text>}
          </View>

          <View style={panel}>
            <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.ink }]}>Change Password</Text>
            <FloatingInput
              label="Current password"
              value={passwords.current}
              error={fieldErrors.current}
              onChangeText={(value) => changeField('current', value)}
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              editable={busy === null}
            />
            <FloatingInput
              label="New password"
              value={passwords.next}
              error={fieldErrors.next}
              onChangeText={(value) => changeField('next', value)}
              autoComplete="new-password"
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              editable={busy === null}
            />
            <FloatingInput
              label="Confirm new password"
              value={passwords.confirmation}
              error={fieldErrors.confirmation}
              onChangeText={(value) => changeField('confirmation', value)}
              autoComplete="new-password"
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              editable={busy === null}
            />
            {passwordFeedback && (
              <Text
                accessibilityRole={passwordFeedback.error ? 'alert' : undefined}
                accessibilityLiveRegion="polite"
                style={[styles.feedback, { color: colors.ink }]}
              >
                {passwordFeedback.message}
              </Text>
            )}
            <ActionButton label="Update Password" onPress={changePassword} busy={busy === 'password'} disabled={busy !== null} />
          </View>

          <View style={panel}>
            <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.ink }]}>App Information</Text>
            <View style={styles.about}>
              <TaskFlowMark size={34} />
              <View>
                <Text style={[styles.appName, { color: colors.ink }]}>{appName}</Text>
                {!!appVersion && <Text style={[styles.feedback, { color: colors.muted }]}>Version {appVersion}</Text>}
              </View>
            </View>
          </View>

          <ActionButton
            label="Log Out"
            tone="danger"
            disabled={busy !== null}
            onPress={() => { setLogoutError(''); setLogoutOpen(true); }}
          />
        </FormScrollView>
      </View>
      {logoutOpen && (
        <ConfirmDialog
          title="Log out?"
          message="You’ll need to sign in again on this device."
          confirmLabel="Log Out"
          onConfirm={logout}
          onCancel={() => setLogoutOpen(false)}
          busy={busy === 'logout'}
          error={logoutError}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20 },
  content: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: 560 },
  scroll: { gap: 14, paddingBottom: 24 },
  panel: { gap: 10, padding: 15, borderWidth: 1, borderRadius: radius.card },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  sectionTitle: { fontFamily: fonts.displayHeavy, fontSize: 18 },
  feedback: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
  about: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  appName: { fontFamily: fonts.bodyBold, fontSize: 16 },
});
