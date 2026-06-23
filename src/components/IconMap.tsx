import {
  Wallet,
  TrendingUp,
  Droplet,
  Zap,
  Flame,
  Wifi,
  Home,
  ShoppingCart,
  Car,
  HeartPulse,
  Popcorn,
  MoreHorizontal,
  Circle,
  type LucideIcon,
} from "lucide-react";

export const ICONS: Record<string, LucideIcon> = {
  wallet: Wallet,
  "trending-up": TrendingUp,
  droplet: Droplet,
  zap: Zap,
  flame: Flame,
  wifi: Wifi,
  home: Home,
  "shopping-cart": ShoppingCart,
  car: Car,
  "heart-pulse": HeartPulse,
  popcorn: Popcorn,
  "more-horizontal": MoreHorizontal,
  circle: Circle,
};

export function CategoryIcon({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICONS[name] || Circle;
  return <Icon className={className} />;
}

export const ICON_OPTIONS = Object.keys(ICONS);
