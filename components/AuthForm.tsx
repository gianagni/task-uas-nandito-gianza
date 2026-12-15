import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fonts, radius } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { TaskFlowMark } from './Illustrations';
import { FormScrollView } from './UI';

type Mode = 'login' | 'register' | 'forgot-password';
type Fields = { name: string; email: string; password: string; confirmPassword: string };
type FieldErrors = Partial<Record<keyof Fields, string>>;

const copy = {
  login: {
    title: 'Welcome back,',
    accent: 'ready to ship?',
    submit: 'Sign In',
  },
  register: {
    title: 'Create an account.',
    accent: 'Own your day.',
    submit: 'Create Account',
  },
  'forgot-password': {
    title: 'Reset your password.',
    accent: 'Get back in.',
    submit: 'Send Reset Link',
  },
};

export function validateAuthFields(mode: Mode, fields: Fields): FieldErrors {
  const errors: FieldErrors = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if (mode !== 'forgot-password' && fields.password.length < 6) {
    errors.password = 'Use at least 6 characters.';
  }
  if (mode === 'register') {
    if (!fields.name.trim()) errors.name = 'Enter your name.';
    if (fields.confirmPassword !== fields.password) {
      errors.confirmPassword = 'Passwords do not match.';
    }
  }
  return errors;
}

function AuthField({
  label,
  error,
  toggle,
  ...input
}: TextInputProps & {
  label: string;
  error?: string;
  toggle?: { visible: boolean; onPress: () => void };
}) {
  const { colors, resolvedMode } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      <View
        style={[
          styles.inputShell,
          { backgroundColor: colors.surface, borderColor: colors.divider },
          focused && { borderColor: colors.ink },
          !!error && { borderColor: colors.danger },
        ]}
      >
        <View style={styles.inputColumn}>
          <Text style={[styles.fieldLabel, { color: colors.muted }]}>{label}</Text>
          <TextInput
            {...input}
            accessibilityLabel={label}
            accessibilityHint={error}
            keyboardAppearance={resolvedMode}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholderTextColor={colors.muted}
            style={[styles.input, { color: colors.ink }]}
          />
        </View>
        {toggle && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={toggle.visible ? 'Hide password' : 'Show password'}
            onPress={toggle.onPress}
            disabled={input.editable === false}
            style={styles.iconButton}
          >
            <Ionicons
              accessible={false}
              name={toggle.visible ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={colors.ink}
            />
          </Pressable>
        )}
      </View>
      {!!error && (
        <Text accessibilityRole="alert" style={[styles.fieldError, { color: colors.ink }]}>
          {error}
        </Text>
      )}
    </View>
  );
}

export default function AuthForm({ mode }: { mode: Mode }) {
  const { colors } = useTheme();
  const { client } = useAuth();
  const router = useRouter();
  const [fields, setFields] = useState<Fields>({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const submitting = useRef(false);
  const screenCopy = copy[mode];
  const isRegister = mode === 'register';
  const isReset = mode === 'forgot-password';

  function changeField(field: keyof Fields, value: string) {
    setFields((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
      ...(field === 'password' ? { confirmPassword: undefined } : {}),
    }));
    setFormError('');
  }

  function backToSignIn() {
    router.dismissTo('/(auth)/login');
  }

  async function submit() {
    if (submitting.current) return;

    const nextErrors = validateAuthFields(mode, fields);
    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length) return;
    if (!client) {
      setFormError('Supabase isn’t configured for this app.');
      return;
    }

    submitting.current = true;
    setPending(true);
    Keyboard.dismiss();
    const email = fields.email.trim();
    const password = fields.password;

    try {
      if (isReset) {
        const { error } = await client.auth.resetPasswordForEmail(email);
        if (error) throw error;
        setEmailSent(true);
      } else if (isRegister) {
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: { data: { name: fields.name.trim() } },
        });
        if (error) throw error;
        if (!data.session) {
          setFields((previous) => ({ ...previous, password: '', confirmPassword: '' }));
          setEmailSent(true);
        }
      } else {
        const { error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Try again in a moment.');
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]}>
      <View style={styles.screen}>
        <FormScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.content}>
            <View style={styles.header}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go back"
                disabled={pending}
                onPress={mode === 'login' ? () => router.dismissTo('/welcome') : backToSignIn}
                style={[styles.back, { borderColor: colors.divider, backgroundColor: colors.surface }]}
              >
                <Ionicons accessible={false} name="arrow-back" size={21} color={colors.ink} />
              </Pressable>
              <View style={styles.brand}>
                <TaskFlowMark size={31} />
                <Text style={[styles.brandName, { color: colors.ink }]}>TaskFlow</Text>
              </View>
              <View style={styles.iconButton} />
            </View>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
              {screenCopy.title}{'\n'}<Text style={{ color: colors.orange }}>{screenCopy.accent}</Text>
            </Text>

            {emailSent ? (
              <View style={[styles.notice, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
                <View style={[styles.badge, { backgroundColor: colors.lime }]}>
                  <Ionicons accessible={false} name="mail-outline" size={23} color={colors.onLime} />
                </View>
                <Text accessibilityRole="header" style={[styles.noticeTitle, { color: colors.ink }]}>
                  Check your email
                </Text>
                <Text accessibilityLiveRegion="polite" style={[styles.noticeText, { color: colors.muted }]}>
                  {isReset
                    ? 'If an account exists for this address, you’ll receive a password reset link.'
                    : 'Follow the confirmation link to activate your account, then sign in.'}
                </Text>
                <Pressable accessibilityRole="button" onPress={backToSignIn} style={styles.textButton}>
                  <Text style={[styles.link, { color: colors.ink }]}>Back to Sign In</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.form}>
                {isRegister && (
                  <AuthField
                    label="Full name"
                    value={fields.name}
                    error={errors.name}
                    onChangeText={(value) => changeField('name', value)}
                    autoComplete="name"
                    autoCapitalize="words"
                    editable={!pending}
                  />
                )}
                <AuthField
                  label="Email address"
                  value={fields.email}
                  error={errors.email}
                  onChangeText={(value) => changeField('email', value)}
                  keyboardType="email-address"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!pending}
                  onSubmitEditing={isReset ? submit : undefined}
                />
                {!isReset && (
                  <AuthField
                    label="Password"
                    value={fields.password}
                    error={errors.password}
                    onChangeText={(value) => changeField('password', value)}
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    autoCapitalize="none"
                    autoCorrect={false}
                    secureTextEntry={!passwordVisible}
                    editable={!pending}
                    toggle={{ visible: passwordVisible, onPress: () => setPasswordVisible((value) => !value) }}
                    onSubmitEditing={isRegister ? undefined : submit}
                  />
                )}
                {isRegister && (
                  <AuthField
                    label="Confirm password"
                    value={fields.confirmPassword}
                    error={errors.confirmPassword}
                    onChangeText={(value) => changeField('confirmPassword', value)}
                    autoComplete="new-password"
                    autoCapitalize="none"
                    autoCorrect={false}
                    secureTextEntry={!passwordVisible}
                    editable={!pending}
                    onSubmitEditing={submit}
                  />
                )}
                {mode === 'login' && (
                  <Pressable
                    accessibilityRole="link"
                    disabled={pending}
                    onPress={() => router.push('/(auth)/forgot-password')}
                    style={[styles.textButton, styles.forgotLink]}
                  >
                    <Text style={[styles.link, { color: colors.ink }]}>Forgot password?</Text>
                  </Pressable>
                )}
                {!!formError && (
                  <Text accessibilityRole="alert" style={[styles.formError, { borderColor: colors.danger, color: colors.ink }]}>
                    {formError}
                  </Text>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={screenCopy.submit}
                  accessibilityState={{ busy: pending, disabled: pending }}
                  disabled={pending}
                  onPress={submit}
                  style={({ pressed }) => [
                    styles.submit,
                    { backgroundColor: colors.ink, opacity: pending || pressed ? 0.78 : 1 },
                  ]}
                >
                  {pending && <ActivityIndicator color={colors.inkInverse} />}
                  <Text style={[styles.submitLabel, { color: colors.inkInverse }]}>{screenCopy.submit}</Text>
                </Pressable>
                <View style={styles.switcher}>
                  <Text style={[styles.noticeText, { color: colors.muted }]}>
                    {mode === 'login' ? 'New to TaskFlow?' : 'Already have an account?'}
                  </Text>
                  <Pressable
                    accessibilityRole="link"
                    disabled={pending}
                    onPress={mode === 'login' ? () => router.push('/(auth)/register') : backToSignIn}
                    style={styles.textButton}
                  >
                    <Text style={[styles.link, { color: colors.ink }]}>
                      {mode === 'login' ? 'Register' : 'Sign In'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        </FormScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 24 },
  content: { width: '100%', maxWidth: 420, alignSelf: 'center', gap: 22 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { width: 48, height: 48, borderWidth: 1, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  iconButton: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  brandName: { fontFamily: fonts.displayHeavy, fontSize: 17 },
  title: { fontFamily: fonts.displayHeavy, fontSize: 34, letterSpacing: -1 },
  form: { gap: 12 },
  field: { gap: 4 },
  inputShell: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.input },
  inputColumn: { flex: 1, minWidth: 0, paddingLeft: 15, paddingRight: 8, paddingTop: 9, paddingBottom: 6 },
  fieldLabel: { fontFamily: fonts.bodySemibold, fontSize: 12 },
  input: { fontFamily: fonts.body, fontSize: 16, minHeight: 34, paddingVertical: 2 },
  fieldError: { marginLeft: 8, fontFamily: fonts.bodySemibold, fontSize: 12 },
  formError: { borderWidth: 1, borderRadius: radius.input, padding: 12, fontFamily: fonts.body, fontSize: 14 },
  textButton: { minHeight: 44, justifyContent: 'center' },
  forgotLink: { alignSelf: 'flex-end' },
  link: { fontFamily: fonts.bodyBold, fontSize: 14, textDecorationLine: 'underline' },
  submit: {
    minHeight: 56, paddingHorizontal: 20, borderRadius: radius.pill, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  submitLabel: { fontFamily: fonts.displayBold, fontSize: 16 },
  switcher: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 6 },
  notice: { alignItems: 'center', padding: 22, gap: 10, borderWidth: 1, borderRadius: radius.card },
  badge: { width: 48, height: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  noticeTitle: { fontFamily: fonts.displayHeavy, fontSize: 21 },
  noticeText: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, textAlign: 'center' },
});
