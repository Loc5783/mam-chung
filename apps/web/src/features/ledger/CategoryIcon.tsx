import {
  Briefcase,
  Car,
  Coffee,
  Ellipsis,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  PiggyBank,
  Receipt,
  ShoppingBag,
  Utensils,
} from "lucide-react";
const icons: Record<string, typeof Ellipsis> = {
  Briefcase,
  Car,
  Coffee,
  Ellipsis,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  PiggyBank,
  Receipt,
  ShoppingBag,
  Utensils,
};
export function CategoryIcon({
  name,
  size = 18,
}: {
  name: string;
  size?: number;
}) {
  const Icon = icons[name] ?? Ellipsis;
  return <Icon size={size} aria-hidden="true" />;
}
