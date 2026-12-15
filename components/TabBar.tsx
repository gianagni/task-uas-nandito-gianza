import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/js-tabs';
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View, type LayoutRectangle } from 'react-native';
import { colors as palette, fonts, radius } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { useMotionEnabled } from './Motion';

type IconName = ComponentProps<typeof Ionicons>['name'];
const createButtonSize = 52;
const createClearance = 10;
const createRise = 10;
const barHeight = 60;
const holdDelay = 150;
const dragThreshold = 6;
const liftedScale = 1.15;

const tabs = {
  index: { label: 'Home', icon: 'home-outline', filledIcon: 'home' },
  tasks: { label: 'Tasks', icon: 'list-outline', filledIcon: 'list' },
  calendar: { label: 'Calendar', icon: 'calendar-outline', filledIcon: 'calendar' },
  profile: { label: 'Profile', icon: 'person-outline', filledIcon: 'person' },
} satisfies Record<string, { label: string; icon: IconName; filledIcon: IconName }>;
type TabName = keyof typeof tabs;
const tabNames = Object.keys(tabs) as TabName[];

type TabGesture = {
  target: TabName;
  offsetX: number;
  offsetY: number;
  active: boolean;
  hold?: ReturnType<typeof setTimeout>;
};

type Highlight = { name: TabName; frame: LayoutRectangle; settling: boolean };

const spring = { stiffness: 350, damping: 30, mass: 0.8, overshootClamping: true, useNativeDriver: true };

export default function TabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const router = useRouter();
  const onHeightChange = useContext(BottomTabBarHeightCallbackContext);
  const { colors, resolvedMode } = useTheme();
  const motionEnabled = useMotionEnabled();
  const selectedKey = state.routes[state.index]?.key;
  const barColor = resolvedMode === 'dark' ? colors.surface : palette.light.ink;
  const rowLayout = useRef<LayoutRectangle | null>(null);
  const slotLayouts = useRef<Partial<Record<TabName, LayoutRectangle>>>({});
  const pillLayouts = useRef<Partial<Record<TabName, LayoutRectangle>>>({});
  const gesture = useRef<TabGesture | null>(null);
  const [highlight, setHighlight] = useState<Highlight | null>(null);
  const [position] = useState(() => new Animated.Value(0));
  const [scale] = useState(() => new Animated.Value(1));
  const [opacity] = useState(() => new Animated.Value(1));

  const selectTab = useCallback((name: TabName) => {
    const route = state.routes.find((item) => item.name === name);
    if (!route) return;
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (route.key !== selectedKey && !event.defaultPrevented) navigateToTab(route.key);
  }, [emitter, navigateToTab, selectedKey, state.routes]);

  const emitTabLongPress = useCallback((name: TabName) => {
    const route = state.routes.find((item) => item.name === name);
    if (route) emitter.emit({ type: 'tabLongPress', target: route.key });
  }, [emitter, state.routes]);

  const interaction = useRef({ motionEnabled, selectTab, emitTabLongPress });
  useLayoutEffect(() => {
    interaction.current = { motionEnabled, selectTab, emitTabLongPress };
  }, [motionEnabled, selectTab, emitTabLongPress]);

  useEffect(() => () => {
    clearTimeout(gesture.current?.hold);
    position.stopAnimation();
    scale.stopAnimation();
    opacity.stopAnimation();
  }, [opacity, position, scale]);

  const responders = useMemo(() => {
    function getPill(name: TabName) {
      const slot = slotLayouts.current[name];
      const pill = pillLayouts.current[name];
      if (!slot || !pill) return;
      return { ...pill, x: slot.x + pill.x, y: slot.y + pill.y };
    }

    function insideBar(x: number, y: number) {
      const row = rowLayout.current;
      return !!row && x >= 0 && x < row.width && y >= createRise && y < row.height;
    }

    function tabAt(x: number) {
      return tabNames.find((name) => {
        const slot = slotLayouts.current[name];
        return slot && x >= slot.x && x < slot.x + slot.width;
      });
    }

    function lift(touch: TabGesture) {
      const frame = getPill(touch.target);
      if (!frame) return;
      clearTimeout(touch.hold);
      touch.active = true;
      position.setValue(frame.x);
      scale.setValue(1);
      opacity.setValue(1);
      setHighlight({ name: touch.target, frame, settling: false });
      if (interaction.current.motionEnabled) {
        Animated.spring(scale, { ...spring, toValue: liftedScale }).start();
      } else {
        scale.setValue(liftedScale);
      }
    }

    function slide(touch: TabGesture, name: TabName, x: number) {
      const frame = getPill(name);
      if (!frame) return;
      if (name !== touch.target) {
        touch.target = name;
        setHighlight({ name, frame, settling: false });
      }
      const offset = Math.max(-5, Math.min(5, (x - frame.x - frame.width / 2) * 0.2));
      if (interaction.current.motionEnabled) {
        Animated.spring(position, { ...spring, toValue: frame.x + offset }).start();
      } else {
        position.setValue(frame.x);
      }
    }

    function finish(name?: TabName) {
      const touch = gesture.current;
      if (!touch) return;
      gesture.current = null;
      clearTimeout(touch.hold);
      const destination = name ?? touch.target;
      const frame = touch.active ? getPill(destination) : undefined;

      if (frame && interaction.current.motionEnabled) {
        const settling: Highlight = { name: destination, frame, settling: true };
        setHighlight(settling);
        Animated.parallel([
          Animated.spring(position, { ...spring, toValue: frame.x }),
          Animated.spring(scale, { ...spring, toValue: 1 }),
          Animated.timing(opacity, { toValue: 0, duration: 140, useNativeDriver: true }),
        ]).start(({ finished }) => {
          if (finished) setHighlight((current) => current === settling ? null : current);
        });
      } else {
        setHighlight(null);
      }

      if (name) interaction.current.selectTab(name);
    }

    function createResponder(name: TabName) {
      return PanResponder.create({
        // Capture above Pressable so a touch releases through one path. Pressable
        // still handles accessibility activation and presses before layout.
        onStartShouldSetPanResponderCapture: (event) =>
          event.nativeEvent.touches.length === 1 && !!rowLayout.current && !!getPill(name),
        onPanResponderGrant: ({ nativeEvent }) => {
          const slot = slotLayouts.current[name];
          if (!slot) return;
          position.stopAnimation();
          scale.stopAnimation();
          opacity.stopAnimation();
          setHighlight(null);
          // The absolute-fill Pressable and its wrapper have the same origin.
          const touch: TabGesture = {
            target: name,
            offsetX: slot.x + nativeEvent.locationX - nativeEvent.pageX,
            offsetY: slot.y + nativeEvent.locationY - nativeEvent.pageY,
            active: false,
          };
          gesture.current = touch;
          touch.hold = setTimeout(() => {
            if (gesture.current !== touch) return;
            lift(touch);
            interaction.current.emitTabLongPress(name);
          }, holdDelay);
        },
        onPanResponderStart: (_, state) => {
          if (state.numberActiveTouches > 1) finish();
        },
        onPanResponderMove: ({ nativeEvent }, { dx, dy }) => {
          const touch = gesture.current;
          if (!touch) return;
          const x = nativeEvent.pageX + touch.offsetX;
          const y = nativeEvent.pageY + touch.offsetY;
          const overBar = insideBar(x, y);

          if (!touch.active && (Math.abs(dx) >= dragThreshold || Math.abs(dy) >= dragThreshold)) {
            clearTimeout(touch.hold);
            if (overBar && Math.abs(dx) >= Math.abs(dy)) lift(touch);
          }

          const target = overBar ? tabAt(x) : undefined;
          if (touch.active && target) slide(touch, target, x);
        },
        onPanResponderRelease: ({ nativeEvent }) => {
          const touch = gesture.current;
          if (!touch) return;
          const x = nativeEvent.pageX + touch.offsetX;
          const y = nativeEvent.pageY + touch.offsetY;
          if (!insideBar(x, y)) {
            finish();
            return;
          }
          const target = tabAt(x);
          if (touch.active) {
            finish(target ?? touch.target);
          } else {
            finish(target === name ? name : undefined);
          }
        },
        onPanResponderTerminate: () => finish(),
      }).panHandlers;
    }

    return {
      index: createResponder('index'),
      tasks: createResponder('tasks'),
      calendar: createResponder('calendar'),
      profile: createResponder('profile'),
    };
  }, [opacity, position, scale]);

  function renderTab(name: TabName) {
    const route = state.routes.find((item) => item.name === name);
    if (!route) return <View key={name} style={styles.tabSlot} />;
    const selected = route.key === selectedKey;
    const { label, icon } = tabs[name];
    const tracking = highlight && !highlight.settling;
    const showActive = selected && !tracking;
    const ink = showActive ? colors.onLime : palette.dark.ink;

    return (
      <View
        key={route.key}
        {...responders[name]}
        style={styles.tabSlot}
        onLayout={({ nativeEvent }) => { slotLayouts.current[name] = nativeEvent.layout; }}
      >
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          onLayout={({ nativeEvent }) => { pillLayouts.current[name] = nativeEvent.layout; }}
          style={[
            styles.pill,
            showActive && { backgroundColor: colors.lime },
            tracking && highlight.name === name && styles.hiddenPill,
          ]}
        >
          <Ionicons accessible={false} name={icon} size={19} color={ink} />
          <Text style={[styles.label, { color: ink }]}>{label}</Text>
        </View>
        <Pressable
          accessibilityRole="tab"
          accessibilityLabel={label}
          accessibilityState={{ selected }}
          onPress={() => selectTab(name)}
          onLongPress={() => emitTabLongPress(name)}
          style={StyleSheet.absoluteFill}
        />
      </View>
    );
  }

  return (
    <View
      onLayout={(event) => onHeightChange?.(event.nativeEvent.layout.height)}
      style={[styles.safe, { paddingBottom: Math.max(insets.bottom, 8), backgroundColor: colors.bg }]}
    >
      <View style={styles.bar}>
        <View
          pointerEvents="none"
          style={[styles.backdrop, { backgroundColor: barColor, borderColor: colors.divider }]}
        />
        <View style={styles.slots} onLayout={({ nativeEvent }) => { rowLayout.current = nativeEvent.layout; }}>
          {renderTab('index')}
          {renderTab('tasks')}
          <View style={styles.createSlot}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create task"
              onPress={() => router.push('/task-form')}
              style={[styles.create, { backgroundColor: colors.orange, borderColor: barColor }]}
            >
              <Ionicons accessible={false} name="add" size={27} color={colors.onLime} />
            </Pressable>
          </View>
          {renderTab('calendar')}
          {renderTab('profile')}
          {highlight && (
            <Animated.View
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={[
                styles.pill,
                styles.glassPill,
                {
                  top: highlight.frame.y,
                  width: highlight.frame.width,
                  height: highlight.frame.height,
                  backgroundColor: colors.tabGlass,
                  borderColor: colors.tabGlassBorder,
                  shadowColor: colors.onLime,
                  opacity,
                  transform: [{ translateX: position }, { scale }],
                },
              ]}
            >
              <Ionicons accessible={false} name={tabs[highlight.name].filledIcon} size={19} color={palette.dark.ink} />
              <Text style={[styles.label, { color: palette.dark.ink }]}>{tabs[highlight.name].label}</Text>
            </Animated.View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { paddingTop: 2, paddingHorizontal: 12 },
  bar: { alignSelf: 'center', width: '100%', maxWidth: 560 },
  backdrop: {
    position: 'absolute', top: createRise, bottom: 0, left: 0, right: 0,
    borderRadius: radius.pill, borderWidth: 1,
  },
  slots: {
    flexDirection: 'row', minHeight: barHeight + createRise,
    paddingHorizontal: 6, paddingBottom: 6, gap: 4,
  },
  tabSlot: {
    flex: 1, minWidth: 0, marginTop: createRise, paddingTop: 6, paddingHorizontal: 4,
    justifyContent: 'center',
  },
  pill: {
    alignSelf: 'stretch', minHeight: 47, borderRadius: radius.pill, gap: 3,
    alignItems: 'center', justifyContent: 'center',
  },
  hiddenPill: { opacity: 0 },
  glassPill: {
    position: 'absolute', left: 0, zIndex: 1, borderWidth: StyleSheet.hairlineWidth,
    shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 7,
  },
  label: { fontFamily: fonts.bodySemibold, fontSize: 10, textAlign: 'center' },
  createSlot: { width: createButtonSize + 2 * createClearance, flexShrink: 0, alignItems: 'center', zIndex: 2 },
  create: {
    width: createButtonSize, height: createButtonSize,
    borderWidth: 1, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center',
  },
});
