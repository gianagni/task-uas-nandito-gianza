const accents = {
  orange: '#FF5A1F',
  lime: '#C8F05A',
  onLime: '#111111',
  onSolidDark: '#FFFFFF',
  tabGlassBorder: 'rgba(255,255,255,0.52)',
  scrim: 'rgba(17,17,17,0.55)',
  darkCardTint: 'rgba(255,255,255,0.065)',
  danger: '#E5484D',
} as const;

export const colors = {
  light: {
    ...accents,
    bg: '#F6F2EA',
    surface: '#FFFFFF',
    surfaceMuted: '#EFE9DD',
    ink: '#111111',
    inkInverse: '#FFFFFF',
    muted: '#7A7268',
    divider: '#E7E1D6',
    tabGlass: 'rgba(255,255,255,0.30)',
  },
  dark: {
    ...accents,
    bg: '#14110D',
    surface: '#201C16',
    surfaceMuted: '#2A241D',
    ink: '#F6F2EA',
    inkInverse: '#111111',
    muted: '#A39A8E',
    divider: '#2E2820',
    tabGlass: 'rgba(226,232,240,0.27)',
  },
} as const;

export const duration = { fast: 120, base: 220, slow: 360 } as const;
export const radius = { card: 24, pill: 999, input: 16 } as const;

export const fonts = {
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemibold: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
  displaySemibold: 'PlusJakartaSans_600SemiBold',
  displayBold: 'PlusJakartaSans_700Bold',
  displayHeavy: 'PlusJakartaSans_800ExtraBold',
} as const;

export const categoryColors = [
  '#FF5A1F',
  '#C8F05A',
  '#5B8DEF',
  '#F5B841',
  '#E5484D',
  '#9B6DFF',
  '#2BB673',
  '#111111',
] as const;

export function categoryForeground(background: string) {
  return background.toUpperCase() === colors.light.ink ? colors.light.onSolidDark : colors.light.onLime;
}
