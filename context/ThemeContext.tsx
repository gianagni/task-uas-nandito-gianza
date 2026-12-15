import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';
import { colors } from '../constants/theme';
import type { ThemeMode } from '../types';

type ResolvedTheme = keyof typeof colors;

interface ThemeValue {
  mode: ThemeMode;
  resolvedMode: ResolvedTheme;
  colors: (typeof colors)[ResolvedTheme];
  ready: boolean;
  setMode: (mode: ThemeMode) => Promise<void>;
}

const themeStorageKey = 'taskflow.theme';
const ThemeContext = createContext<ThemeValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemMode = useColorScheme();
  const [mode, setStoredMode] = useState<ThemeMode>('system');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function restoreTheme() {
      try {
        const stored = await AsyncStorage.getItem(themeStorageKey);
        if (mounted && (stored === 'light' || stored === 'dark' || stored === 'system')) {
          setStoredMode(stored);
        }
      } catch {
        // Use the system theme if device storage is unavailable.
      } finally {
        if (mounted) setReady(true);
      }
    }

    void restoreTheme();
    return () => {
      mounted = false;
    };
  }, []);

  async function setMode(nextMode: ThemeMode) {
    await AsyncStorage.setItem(themeStorageKey, nextMode);
    setStoredMode(nextMode);
  }

  const resolvedMode = mode === 'system' ? (systemMode ?? 'light') : mode;

  return (
    <ThemeContext.Provider value={{ mode, resolvedMode, colors: colors[resolvedMode], ready, setMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const theme = useContext(ThemeContext);
  if (!theme) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return theme;
}
