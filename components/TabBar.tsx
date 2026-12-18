import Ionicons from '@expo/vector-icons/Ionicons';
import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/js-tabs';
import { useCallback, useContext, type ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, GestureStateManager, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation, interpolate, Extrapolation, ReduceMotion, useAnimatedStyle,
  useDerivedValue, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { colors as palette, fonts, radius } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';

type IconName = ComponentProps<typeof Ionicons>['name'];
const barTopInset = 10;
const barHeight = 60;
const rowPadding = 6;
const slotGap = 4;
const slotPadding = 4;
const pillHeight = 47;
const lensOverhang = 5;
const holdDelay = 150;
const dragThreshold = 6;
const liftedScale = 1.15;
const spring = { stiffness: 350, damping: 30, mass: 0.8, overshootClamping: true };

const tabs = {
  index: { label: 'Home', icon: 'home-outline', filledIcon: 'home' },
  tasks: { label: 'Tasks', icon: 'list-outline', filledIcon: 'list' },
  calendar: { label: 'Calendar', icon: 'calendar-outline', filledIcon: 'calendar' },
  profile: { label: 'Profile', icon: 'person-outline', filledIcon: 'person' },
} as const satisfies Record<string, { label: string; icon: IconName; filledIcon: IconName }>;
type TabName = keyof typeof tabs;
const tabNames: readonly TabName[] = ['index', 'tasks', 'calendar', 'profile'];
const glyphs = Ionicons.getRawGlyphMap();

type Point = { x: number; y: number };
type Contact = Point & { tab: number };
type BarSize = { width: number; height: number };

function tabWidth(width: number) {
  'worklet';
  return (width - 2 * rowPadding - 3 * slotGap) / 4;
}

function tabCenter(index: number, width: number) {
  'worklet';
  return rowPadding + (index + 0.5) * tabWidth(width) + index * slotGap;
}

function tabAt(x: number, width: number) {
  'worklet';
  const index = Math.floor((x - rowPadding + slotGap / 2) / (tabWidth(width) + slotGap));
  return Math.max(0, Math.min(3, index));
}

function insideBar({ x, y }: Point, { width, height }: BarSize) {
  'worklet';
  return x >= 0 && x < width && y >= barTopInset && y < height;
}

function TabContents({ name, index, selected, selectedInk, activeColor, bar, lensX, lift, lensVisible, reduceMotion }: {
  name: TabName;
  index: number;
  selected: boolean;
  selectedInk: string;
  activeColor: string;
  bar: SharedValue<BarSize>;
  lensX: SharedValue<number>;
  lift: SharedValue<number>;
  lensVisible: SharedValue<boolean>;
  reduceMotion: boolean;
}) {
  const { label, icon, filledIcon } = tabs[name];
  const proximity = useDerivedValue(() => {
    if (!lensVisible.value) return 0;
    const { width } = bar.value;
    const distance = Math.abs(lensX.value - tabCenter(index, width));
    return interpolate(distance, [0, tabWidth(width) + slotGap], [1, 0], Extrapolation.CLAMP);
  });
  const pillStyle = useAnimatedStyle(() => ({
    backgroundColor: selected && !lensVisible.value ? activeColor : 'transparent',
  }));
  const textStyle = useAnimatedStyle(() => ({
    color: selected && !lensVisible.value ? selectedInk : palette.dark.ink,
  }));
  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: reduceMotion ? 1 : 1 + (liftedScale - 1) * lift.value * proximity.value }],
  }));
  // Both glyphs occupy the same space. At any position exactly one is visible.
  const outlineStyle = useAnimatedStyle(() => ({ opacity: proximity.value > 0.5 ? 0 : 1 }));
  const filledStyle = useAnimatedStyle(() => ({ opacity: proximity.value > 0.5 ? 1 : 0 }));

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.pill, pillStyle]}
    >
      <Animated.View style={iconStyle}>
        <Animated.Text style={[styles.icon, textStyle, outlineStyle]}>
          {String.fromCodePoint(Number(glyphs[icon]))}
        </Animated.Text>
        <Animated.Text style={[StyleSheet.absoluteFill, styles.icon, textStyle, filledStyle]}>
          {String.fromCodePoint(Number(glyphs[filledIcon]))}
        </Animated.Text>
      </Animated.View>
      <Animated.Text style={[styles.label, textStyle]}>{label}</Animated.Text>
    </Animated.View>
  );
}

export default function TabBar({ state, emitter, navigateToTab, insets, onHeightMeasured }: BottomTabBarProps & {
  onHeightMeasured?: (height: number) => void;
}) {
  const onHeightChange = useContext(BottomTabBarHeightCallbackContext);
  const { colors, resolvedMode } = useTheme();
  const reduceMotion = useReducedMotion();
  const selectedKey = state.routes[state.index]?.key;
  const barColor = resolvedMode === 'dark' ? colors.surface : palette.light.ink;
  const available = tabNames.map((name) => state.routes.some((route) => route.name === name));

  const bar = useSharedValue<BarSize>({ width: 0, height: 0 });
  const contact = useSharedValue<Contact | null>(null);
  const hold = useSharedValue(0);
  const active = useSharedValue(false);
  const lensX = useSharedValue(0);
  const lift = useSharedValue(0);
  const lensVisible = useSharedValue(false);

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

  function moveLens(x: number) {
    'worklet';
    const { width } = bar.value;
    lensX.value = Math.max(rowPadding, Math.min(width - rowPadding, x));
  }

  function begin(tag: number, x: number) {
    'worklet';
    active.value = true;
    cancelAnimation(lift);
    moveLens(x);
    lensVisible.value = true;
    lift.value = reduceMotion ? 1 : withSpring(1, spring);
    GestureStateManager.activate(tag);
  }

  function finish(point?: Point) {
    'worklet';
    cancelAnimation(hold);
    contact.value = null;
    if (!active.value) return;
    active.value = false;

    const size = bar.value;
    const valid = point !== undefined && insideBar(point, size);
    if (valid) moveLens(point.x);
    const target = tabAt(lensX.value, size.width);
    const shouldSelect = valid && available[target];
    const restingX = shouldSelect ? tabCenter(target, size.width) : lensX.value;
    if (shouldSelect) scheduleOnRN(selectTab, tabNames[target]);

    if (reduceMotion) {
      lensX.value = restingX;
      lift.value = 0;
      lensVisible.value = false;
    } else {
      lensX.value = withSpring(restingX, spring);
      lift.value = withSpring(0, spring, (finished) => {
        if (finished && !active.value) {
          lensX.value = restingX;
          lensVisible.value = false;
        }
      });
    }
  }

  const gesture = usePanGesture({
    manualActivation: true,
    cancelsJSResponder: true,
    cancelsTouchesInView: true,
    shouldCancelWhenOutside: false,
    maxPointers: 1,
    onTouchesDown(event) {
      'worklet';
      const point = event.changedTouches[0];
      const size = bar.value;
      if (event.numberOfTouches !== 1 || !point || !insideBar(point, size)) {
        finish();
        GestureStateManager.fail(event.handlerTag);
        return;
      }

      const tab = tabAt(point.x, size.width);
      if (!available[tab] || Math.abs(point.x - tabCenter(tab, size.width)) > tabWidth(size.width) / 2) {
        GestureStateManager.fail(event.handlerTag);
        return;
      }

      contact.value = { x: point.x, y: point.y, tab };
      hold.value = 0;
      const tag = event.handlerTag;
      // Honor the hold delay even when the system disables visual animations.
      hold.value = withDelay(holdDelay, withTiming(1, { duration: 0, reduceMotion: ReduceMotion.Never }, (finished) => {
        const start = contact.value;
        if (!finished || !start || active.value) return;
        begin(tag, start.x);
        scheduleOnRN(emitTabLongPress, tabNames[start.tab]);
      }), ReduceMotion.Never);
    },
    onTouchesMove(event) {
      'worklet';
      const start = contact.value;
      const point = event.changedTouches[0];
      if (!start || !point) return;

      if (active.value) {
        moveLens(point.x);
        return;
      }

      const dx = Math.abs(point.x - start.x);
      const dy = Math.abs(point.y - start.y);
      if (Math.max(dx, dy) < dragThreshold) return;
      cancelAnimation(hold);
      if (dx >= dy && insideBar(point, bar.value)) begin(event.handlerTag, point.x);
    },
    onTouchesUp(event) {
      'worklet';
      finish(event.changedTouches[0]);
    },
    onTouchesCancel() {
      'worklet';
      finish();
    },
    onDeactivate(event) {
      'worklet';
      finish(event.canceled ? undefined : event);
    },
    onFinalize(event) {
      'worklet';
      finish(event.canceled ? undefined : event);
    },
  });

  const glassStyle = useAnimatedStyle(() => {
    const { width, height } = bar.value;
    const baseWidth = Math.max(1, tabWidth(width) - 2 * slotPadding);
    const centerY = (height + barTopInset) / 2;
    const fullHeight = Math.max(pillHeight, height - barTopInset + 2 * lensOverhang);
    const opacity = lensVisible.value ? 1 : 0;

    if (reduceMotion) {
      const glassWidth = baseWidth * liftedScale;
      return {
        width: glassWidth, height: fullHeight, opacity,
        transform: [{ translateX: lensX.value - glassWidth / 2 }, { translateY: centerY - fullHeight / 2 }],
      };
    }

    return {
      width: baseWidth, height: pillHeight, opacity,
      transform: [
        { translateX: lensX.value - baseWidth / 2 },
        { translateY: centerY - pillHeight / 2 },
        { scaleX: 1 + (liftedScale - 1) * lift.value },
        { scaleY: 1 + (fullHeight / pillHeight - 1) * lift.value },
      ],
    };
  });

  function renderTab(name: TabName, index: number) {
    const route = state.routes.find((item) => item.name === name);
    if (!route) return <View key={name} style={styles.tabSlot} />;
    const selected = route.key === selectedKey;
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityLabel={tabs[name].label}
        accessibilityState={{ selected }}
        onPress={() => selectTab(name)}
        onLongPress={() => emitTabLongPress(name)}
        style={styles.tabSlot}
      >
        <TabContents
          name={name} index={index} selected={selected} selectedInk={colors.onLime} activeColor={colors.lime}
          bar={bar} lensX={lensX} lift={lift} lensVisible={lensVisible} reduceMotion={reduceMotion}
        />
      </Pressable>
    );
  }

  return (
    <View
      onLayout={({ nativeEvent: { layout: { height } } }) => {
        onHeightChange?.(height);
        onHeightMeasured?.(height);
      }}
      style={[styles.safe, { paddingBottom: Math.max(insets.bottom, 8), backgroundColor: colors.bg }]}
    >
      <View style={styles.bar}>
        <View
          pointerEvents="none"
          style={[styles.backdrop, { backgroundColor: barColor, borderColor: colors.divider }]}
        />
        <GestureDetector gesture={gesture}>
          <View
            collapsable={Platform.OS === 'web' ? undefined : false}
            style={styles.slots}
            onLayout={({ nativeEvent: { layout: { width, height } } }) => { bar.value = { width, height }; }}
          >
            {/* The glass is behind the original tab content and owns no labels. */}
            <Animated.View
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={[
                styles.glass,
                { backgroundColor: colors.tabGlass, borderColor: colors.tabGlassBorder, shadowColor: colors.onLime },
                glassStyle,
              ]}
            />
            {renderTab('index', 0)}
            {renderTab('tasks', 1)}
            {renderTab('calendar', 2)}
            {renderTab('profile', 3)}
          </View>
        </GestureDetector>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { paddingTop: 2, paddingHorizontal: 12 },
  bar: { alignSelf: 'center', width: '100%', maxWidth: 560 },
  backdrop: {
    position: 'absolute', top: barTopInset, bottom: 0, left: 0, right: 0,
    borderRadius: radius.pill, borderWidth: 1,
  },
  slots: {
    flexDirection: 'row', minHeight: barHeight + barTopInset,
    paddingHorizontal: rowPadding, paddingBottom: 6, gap: slotGap,
  },
  tabSlot: {
    flex: 1, minWidth: 0, marginTop: barTopInset, paddingTop: 6, paddingHorizontal: slotPadding,
    justifyContent: 'center',
  },
  pill: {
    alignSelf: 'stretch', minHeight: pillHeight, borderRadius: radius.pill, gap: 3,
    alignItems: 'center', justifyContent: 'center',
  },
  glass: {
    position: 'absolute', top: 0, left: 0, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth,
    shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 7,
  },
  icon: { fontFamily: Ionicons.getFontFamily(), fontSize: 19, textAlign: 'center' },
  label: { fontFamily: fonts.bodySemibold, fontSize: 10, textAlign: 'center' },
});
