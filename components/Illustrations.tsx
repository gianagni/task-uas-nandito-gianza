import { Platform } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { useTheme } from '../context/ThemeContext';

export const decorativeSvgProps = Platform.OS === 'web' ? { 'aria-hidden': true } : { accessible: false };

export function TaskFlowMark({ size = 38 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none" {...decorativeSvgProps}>
      <Path
        d="M8 12a4 4 0 0 1 4-4h24a4 4 0 0 1 4 4v7.5a4.5 4.5 0 0 0 0 9V36a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4v-7.5a4.5 4.5 0 0 0 0-9z"
        fill={colors.orange}
        stroke={colors.onLime}
        strokeWidth={2.5}
      />
      <Path d="M17.5 24.5 22 29 31 19" stroke={colors.onLime} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function WelcomeTickets() {
  const { colors } = useTheme();
  const outline = colors.onLime;
  return (
    <Svg width="100%" height="100%" viewBox="0 0 300 220" fill="none" {...decorativeSvgProps}>
      <G transform="translate(36 22) rotate(-7)">
        <Rect width={210} height={106} rx={20} fill={colors.surface} stroke={colors.ink} strokeWidth={2.8} />
        <Rect x={20} y={18} width={64} height={14} rx={7} fill={colors.lime} stroke={outline} strokeWidth={2} />
        <Rect x={20} y={40} width={130} height={10} rx={5} fill={colors.ink} opacity={0.16} />
        <Line x1={18} y1={64} x2={192} y2={64} stroke={colors.divider} strokeWidth={2} strokeDasharray="5 5" />
      </G>
      <G transform="translate(52 54) rotate(4)">
        <Rect width={212} height={108} rx={20} fill={colors.surfaceMuted} stroke={colors.ink} strokeWidth={2.8} />
        <Rect x={20} y={20} width={54} height={14} rx={7} fill={colors.ink} />
      </G>
      <G transform="translate(38 84) rotate(-1.5)">
        <Rect width={224} height={114} rx={22} fill={colors.orange} stroke={outline} strokeWidth={3} />
        <Circle cx={0} cy={70} r={10} fill={colors.bg} stroke={outline} strokeWidth={3} />
        <Circle cx={224} cy={70} r={10} fill={colors.bg} stroke={outline} strokeWidth={3} />
        <Rect x={-13} y={58} width={11} height={24} fill={colors.bg} />
        <Rect x={226} y={58} width={11} height={24} fill={colors.bg} />
        <Line x1={20} y1={70} x2={204} y2={70} stroke={outline} strokeOpacity={0.28} strokeWidth={2.2} strokeDasharray="5 5" />
        <Rect x={18} y={16} width={66} height={18} rx={9} fill={outline} />
        <Rect x={27} y={23} width={48} height={4} rx={2} fill={colors.onSolidDark} />
        <Rect x={92} y={16} width={44} height={18} rx={9} fill={colors.lime} stroke={outline} strokeWidth={2} />
        <Rect x={18} y={44} width={140} height={11} rx={5.5} fill={outline} />
        <Rect x={18} y={83} width={68} height={16} rx={8} fill={outline} opacity={0.22} />
        <Rect x={148} y={80} width={58} height={22} rx={11} fill={outline} />
        <Path d="M170 91h14m-5-5 5 5-5 5" stroke={colors.onSolidDark} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </G>
      <G transform="translate(232 68)">
        <Circle cx={20} cy={20} r={18} fill={colors.lime} stroke={outline} strokeWidth={2.8} />
        <Path d="m12.5 20.5 5 5L28 14.5" stroke={outline} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      </G>
    </Svg>
  );
}

export function EmptyCategoriesIllustration() {
  const { colors } = useTheme();
  const outline = colors.onLime;
  return (
    <Svg width={156} height={120} viewBox="0 0 180 140" fill="none" {...decorativeSvgProps}>
      <Rect x={26} y={40} width={70} height={32} rx={16} fill={colors.orange} stroke={outline} strokeWidth={2.5} />
      <Rect x={84} y={40} width={70} height={32} rx={16} fill={colors.surface} stroke={colors.ink} strokeWidth={2.5} />
      <Rect x={46} y={80} width={88} height={32} rx={16} fill={colors.lime} stroke={outline} strokeWidth={2.5} />
      <Circle cx={44} cy={56} r={5} fill={outline} />
      <Circle cx={102} cy={56} r={5} fill={colors.ink} opacity={0.3} />
      <Circle cx={64} cy={96} r={5} fill={outline} />
    </Svg>
  );
}

export function EmptyDateIllustration() {
  const { colors } = useTheme();
  return (
    <Svg width={112} height={84} viewBox="0 0 180 140" fill="none" {...decorativeSvgProps}>
      <Rect x={34} y={26} width={112} height={90} rx={20} fill={colors.surface} stroke={colors.ink} strokeWidth={2.5} />
      <Rect x={35} y={27} width={110} height={26} rx={12} fill={colors.orange} />
      <Path d="M34 53h112M64 18v14M116 18v14" stroke={colors.ink} strokeWidth={2.5} strokeLinecap="round" />
      <Circle cx={90} cy={84} r={16} fill={colors.lime} stroke={colors.onLime} strokeWidth={2.3} />
      <Path d="m83 84.5 4.5 4.5 9.5-10" stroke={colors.onLime} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
