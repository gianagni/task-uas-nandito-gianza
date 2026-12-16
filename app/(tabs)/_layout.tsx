import Ionicons from '@expo/vector-icons/Ionicons';
import { usePathname, useRouter } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useMotionEnabled, usePressFeedback } from '../../components/Motion';
import TabBar from '../../components/TabBar';
import { radius } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';

function CreateTaskBubble({ bottom }: { bottom: number }) {
  const router = useRouter();
  const { colors } = useTheme();
  const motion = useMotionEnabled();
  const { opacity, onPressIn, onPressOut } = usePressFeedback();
  const scale = useMemo(() => opacity.interpolate({
    inputRange: [0.72, 1], outputRange: [0.94, 1], extrapolate: 'clamp',
  }), [opacity]);

  return (
    <Animated.View style={[
      styles.bubble,
      { bottom, backgroundColor: colors.orange, shadowColor: colors.onLime },
      motion ? { transform: [{ scale }] } : { opacity },
    ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Create task"
        onPress={() => router.push('/task-form')}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        style={styles.bubbleButton}
      >
        <Ionicons accessible={false} name="add" size={27} color={colors.onLime} />
      </Pressable>
    </Animated.View>
  );
}

export default function SignedInLayout() {
  const { colors } = useTheme();
  const pathname = usePathname();
  const [barHeight, setBarHeight] = useState(0);
  const [keyboardVisible, setKeyboardVisible] = useState(() => Keyboard.isVisible());
  const hasCreateBubble = pathname === '/' || pathname === '/tasks' || pathname === '/calendar';

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return (
    <View style={styles.layout}>
      <Tabs
        backBehavior="history"
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
        tabBar={(props) => <TabBar {...props} onHeightMeasured={setBarHeight} />}
      >
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="tasks" options={{ title: 'Tasks' }} />
        <Tabs.Screen name="calendar" options={{ title: 'Calendar' }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      </Tabs>
      {/* The measured bar already includes its bottom safe-area inset. */}
      {hasCreateBubble && !keyboardVisible && barHeight > 0 && <CreateTaskBubble bottom={barHeight + 16} />}
    </View>
  );
}

const styles = StyleSheet.create({
  layout: { flex: 1 },
  bubble: {
    position: 'absolute', right: 20, width: 56, height: 56, borderRadius: radius.pill,
    zIndex: 2, elevation: 4, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.24, shadowRadius: 6,
  },
  bubbleButton: { flex: 1, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
