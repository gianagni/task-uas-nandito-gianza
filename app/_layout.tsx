import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { fonts, radius } from '../constants/theme';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import { MotionProvider } from '../components/Motion';

const fontAssets = {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  ...Ionicons.font,
};

function RootNavigation() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const { colors, ready, resolvedMode } = useTheme();
  const { session, sessionStatus, retrySession } = useAuth();
  const navigationTheme = {
    ...(resolvedMode === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      background: colors.bg, card: colors.surface, text: colors.ink,
      border: colors.divider, primary: colors.ink, notification: colors.danger,
    },
  };

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <StatusBar style={resolvedMode === 'dark' ? 'light' : 'dark'} />
      {!ready || (!fontsLoaded && !fontError) || sessionStatus === 'loading' ? (
        <SafeAreaView style={[styles.loading, { backgroundColor: colors.bg }]}>
          <ActivityIndicator color={colors.ink} accessibilityLabel="Loading TaskFlow" />
        </SafeAreaView>
      ) : sessionStatus === 'error' ? (
        <SafeAreaView style={[styles.loading, { backgroundColor: colors.bg }]}>
          <Text accessibilityRole="alert" style={[styles.error, { color: colors.ink }]}>
            Couldn’t restore your session.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={retrySession}
            style={[styles.retry, { backgroundColor: colors.ink }]}
          >
            <Text style={[styles.retryLabel, { color: colors.inkInverse }]}>Retry</Text>
          </Pressable>
        </SafeAreaView>
      ) : (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="index" />
          <Stack.Protected guard={!session} redirectTo="(tabs)">
            <Stack.Screen name="welcome" />
            <Stack.Screen name="(auth)/login" />
            <Stack.Screen name="(auth)/register" />
            <Stack.Screen name="(auth)/forgot-password" />
          </Stack.Protected>
          <Stack.Protected guard={!!session} redirectTo="welcome">
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="categories" />
            <Stack.Screen name="settings" />
            <Stack.Screen name="task/[id]" />
            <Stack.Screen name="task-form" options={{ presentation: 'modal' }} />
          </Stack.Protected>
        </Stack>
      )}
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView>
      <SafeAreaProvider>
        <ThemeProvider>
          <AuthProvider>
            <MotionProvider>
              <RootNavigation />
            </MotionProvider>
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  error: { fontFamily: fonts.body, fontSize: 16, textAlign: 'center' },
  retry: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 24, borderRadius: radius.pill },
  retryLabel: { fontFamily: fonts.bodyBold, fontSize: 15 },
});
