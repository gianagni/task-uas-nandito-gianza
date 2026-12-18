import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Platform } from 'react-native';
import { duration } from '../constants/theme';

const MotionContext = createContext(false);

export function MotionProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    let receivedChange = false;
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', (reduced) => {
      receivedChange = true;
      setEnabled(!reduced);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (active && !receivedChange) setEnabled(!reduced);
    }).catch(() => {});
    return () => {
      active = false;
      listener.remove();
    };
  }, []);

  return <MotionContext.Provider value={enabled}>{children}</MotionContext.Provider>;
}

export function useMotionEnabled() {
  return useContext(MotionContext);
}

export function usePressFeedback() {
  const motion = useMotionEnabled();
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!motion) opacity.setValue(1);
    return () => opacity.stopAnimation();
  }, [motion, opacity]);

  function setOpacity(value: number) {
    if (!motion) {
      opacity.setValue(value);
      return;
    }
    Animated.timing(opacity, { toValue: value, duration: duration.fast, useNativeDriver: Platform.OS !== 'web' }).start();
  }

  return { opacity, onPressIn: () => setOpacity(0.72), onPressOut: () => setOpacity(1) };
}
