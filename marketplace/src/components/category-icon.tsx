import { AppWindow, Armchair, BrickWall, Flame, Layers, PaintRoller, Sprout, Wrench, Zap, Droplets, type LucideIcon } from "lucide-react";
import type { Category, CategoryIcon as IconName } from "@/domain/types";

export const categoryIcons: Record<IconName, LucideIcon> = {
  pedreiro: BrickWall,
  jardineiro: Sprout,
  eletricista: Zap,
  encanador: Droplets,
  vidraceiro: AppWindow,
  pintor: PaintRoller,
  gesseiro: Layers,
  serralheiro: Flame,
  montador: Armchair,
  outros: Wrench,
};

export function CategoryIcon({ icon, className = "size-5" }: { icon: IconName; className?: string }) {
  const Icon = categoryIcons[icon] ?? Wrench;
  return <Icon className={className} aria-hidden />;
}

export function CategoryTile({ category, className = "size-12 rounded-2xl", iconClassName = "size-6" }: { category: Category; className?: string; iconClassName?: string }) {
  return (
    <span className={`grid shrink-0 place-items-center ${className}`} style={{ color: category.color, backgroundColor: `${category.color}17` }}>
      <CategoryIcon icon={category.icon} className={iconClassName} />
    </span>
  );
}

export function CategoryTag({ category }: { category: Category }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-bold" style={{ color: category.color }}>
      <CategoryIcon icon={category.icon} className="size-3.5" />
      {category.shortName}
    </span>
  );
}
