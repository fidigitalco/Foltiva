import {
  Book,
  Briefcase,
  Car,
  Coffee,
  Dumbbell,
  Gift,
  Heart,
  Pill,
  Plane,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Star,
  Tag,
  Ticket,
  type LucideIcon,
} from 'lucide-react-native';

import type { CategoryIconName } from '@/types';

export const CATEGORY_ICON_MAP: Record<CategoryIconName, LucideIcon> = {
  'shopping-bag': ShoppingBag,
  'shopping-cart': ShoppingCart,
  coffee: Coffee,
  shirt: Shirt,
  sparkles: Sparkles,
  pill: Pill,
  dumbbell: Dumbbell,
  plane: Plane,
  ticket: Ticket,
  tag: Tag,
  heart: Heart,
  book: Book,
  car: Car,
  gift: Gift,
  star: Star,
  briefcase: Briefcase,
};

export const CategoryIcon = ({ name, size = 18, color }: { name: CategoryIconName; size?: number; color: string }) => {
  const Icon = CATEGORY_ICON_MAP[name] ?? Tag;
  return <Icon size={size} color={color} strokeWidth={2} />;
};
