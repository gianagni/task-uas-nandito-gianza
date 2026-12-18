import { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors as palette, duration, fonts, radius } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { decorativeSvgProps } from './Illustrations';
import { useMotionEnabled } from './Motion';

interface ProgressCardProps {
  total: number;
  unfinished: number;
  finished: number;
  nearDeadline: number;
  completionPercentage: number;
}

const ringRadius = 34;
const circumference = 2 * Math.PI * ringRadius;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const ringArc = {
  cx: 42, cy: 42, r: ringRadius, fill: 'none', strokeWidth: 7, strokeLinecap: 'round',
  transform: 'rotate(-90 42 42)', strokeDasharray: circumference + ' ' + circumference,
} as const;

export default function ProgressCard({
  total, unfinished, finished, nearDeadline, completionPercentage,
}: ProgressCardProps) {
  const { colors, resolvedMode } = useTheme();
  const motionEnabled = useMotionEnabled();
  const web = Platform.OS === 'web';
  const progress = useRef(new Animated.Value(completionPercentage)).current;
  const strokeOffset = progress.interpolate({ inputRange: [0, 100], outputRange: [circumference, 0], extrapolate: 'clamp' });
  const strokeOpacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' });

  useEffect(() => {
    if (web) return;
    if (!motionEnabled) {
      progress.setValue(completionPercentage);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: completionPercentage, duration: duration.base, useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [completionPercentage, motionEnabled, progress, web]);

  const dark = resolvedMode === 'dark';
  const background = dark ? colors.surface : colors.ink;
  const foreground = dark ? colors.ink : colors.inkInverse;
  const muted = palette.dark.muted;
  const stats = [
    { label: 'Total tasks', count: total, color: foreground },
    { label: 'Unfinished', count: unfinished, color: foreground },
    { label: 'Finished', count: finished, color: colors.lime },
    { label: 'Near deadline', count: nearDeadline, color: colors.orange },
  ];

  return (
    <View style={[styles.card, { backgroundColor: background, borderColor: dark ? colors.divider : background }]}>
      <View style={styles.overview}>
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Completion progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={completionPercentage}
          style={styles.ring}
        >
          <Svg width={84} height={84} viewBox="0 0 84 84" {...decorativeSvgProps}>
            <Circle cx={42} cy={42} r={ringRadius} fill="none" stroke={foreground} strokeOpacity={0.16} strokeWidth={7} />
            {web ? (
              <circle
                {...ringArc} stroke={colors.lime}
                strokeDashoffset={circumference * (1 - completionPercentage / 100)}
                strokeOpacity={completionPercentage > 0 ? 1 : 0}
                style={motionEnabled ? { transition: 'stroke-dashoffset ' + duration.base + 'ms ease' } : undefined}
              />
            ) : (
              <AnimatedCircle
                {...ringArc} stroke={colors.lime}
                strokeDashoffset={strokeOffset} strokeOpacity={strokeOpacity}
              />
            )}
          </Svg>
          <View style={[StyleSheet.absoluteFill, styles.ringValue]}>
            <Text style={[styles.percent, { color: foreground }]}>{completionPercentage}%</Text>
          </View>
        </View>
        <View style={styles.overviewText}>
          <Text accessibilityRole="header" style={[styles.heading, { color: foreground }]}>Overall progress</Text>
          <Text style={[styles.caption, { color: muted }]}>{finished} of {total} tasks completed</Text>
        </View>
      </View>
      <View style={styles.stats}>
        {stats.map(({ label, count, color }) => (
          <View key={label} style={[styles.stat, { backgroundColor: colors.darkCardTint }]}>
            <Text style={[styles.count, { color }]}>{count}</Text>
            <Text style={[styles.caption, { color: muted }]}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.card, padding: 16, gap: 13 },
  overview: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  overviewText: { flex: 1, gap: 4 },
  heading: { fontFamily: fonts.displayHeavy, fontSize: 18 },
  ring: { width: 84, height: 84, alignItems: 'center', justifyContent: 'center' },
  ringValue: { alignItems: 'center', justifyContent: 'center' },
  percent: { fontFamily: fonts.displayHeavy, fontSize: 18 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: {
    flexBasis: '47%', flexGrow: 1, borderRadius: radius.input, gap: 2,
    paddingVertical: 9, paddingHorizontal: 12,
  },
  count: { fontFamily: fonts.displayHeavy, fontSize: 21 },
  caption: { fontFamily: fonts.bodyMedium, fontSize: 13 },
});
