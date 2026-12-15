import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import type { CategoryIconId } from '../types';

const categoryGlyphs: Record<CategoryIconId, ComponentProps<typeof Ionicons>['name']> = {
  briefcase: 'briefcase-outline',
  user: 'person-outline',
  book: 'book-outline',
  bag: 'bag-handle-outline',
  heart: 'heart-outline',
  wallet: 'wallet-outline',
  sparkles: 'sparkles-outline',
  home: 'home-outline',
};

export function CategoryIcon({ icon, color, size = 21 }: { icon: CategoryIconId; color: string; size?: number }) {
  return <Ionicons accessible={false} name={categoryGlyphs[icon]} size={size} color={color} />;
}
