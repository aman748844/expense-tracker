import {
  Utensils,
  Plane,
  ShoppingBag,
  Receipt,
  Home,
  Film,
  HeartPulse,
  GraduationCap,
  Repeat,
  Briefcase,
  Laptop,
  Building2,
  TrendingUp,
  Gift,
  Tag,
  Banknote,
  Landmark,
  CreditCard,
  Wallet,
  PiggyBank,
} from 'lucide-react';

const ICON_MAP = {
  utensils: Utensils,
  plane: Plane,
  'shopping-bag': ShoppingBag,
  receipt: Receipt,
  home: Home,
  film: Film,
  'heart-pulse': HeartPulse,
  'graduation-cap': GraduationCap,
  repeat: Repeat,
  briefcase: Briefcase,
  laptop: Laptop,
  'building-2': Building2,
  'trending-up': TrendingUp,
  gift: Gift,
  tag: Tag,
  banknote: Banknote,
  landmark: Landmark,
  'credit-card': CreditCard,
  wallet: Wallet,
  'piggy-bank': PiggyBank,
};

export const getIconComponent = (iconName) => ICON_MAP[iconName] || Tag;

export const CategoryIcon = ({ icon, color = '#6366f1', size = 18, className = '' }) => {
  const Icon = getIconComponent(icon);
  return (
    <span
      className={`inline-flex items-center justify-center rounded-xl shrink-0 ${className}`}
      style={{
        backgroundColor: `${color}18`,
        color,
      }}
    >
      <Icon size={size} aria-hidden="true" />
    </span>
  );
};

export const AVAILABLE_ICONS = Object.keys(ICON_MAP);

