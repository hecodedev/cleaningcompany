"use client";

import { useEffect, useRef } from "react";
import { chipClass } from "@/components/ui/primitives";
import type { Category } from "@/domain/types";
import { CategoryIcon } from "./category-icon";

export function CategoryChips({ categories, value, onChange }: { categories: Category[]; value: string; onChange: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = ref.current;
    const active = list?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!list || !active) return;
    const left = active.offsetLeft - list.offsetLeft;
    if (left < list.scrollLeft || left + active.offsetWidth > list.scrollLeft + list.clientWidth) {
      list.scrollTo({ left: left - 20 });
    }
  }, [value]);

  return (
    <div ref={ref} role="group" aria-label="Filtrar por categoria" className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 py-1 md:mx-0 md:flex-wrap md:gap-1.5 md:px-0 xl:[&_button]:px-3">
      <button type="button" aria-pressed={!value} className={chipClass(!value)} onClick={() => onChange("")}>Todas</button>
      {categories.map((c) => (
        <button key={c.id} type="button" aria-pressed={value === c.id} className={chipClass(value === c.id)} onClick={() => onChange(value === c.id ? "" : c.id)}>
          <span style={{ color: value === c.id ? undefined : c.color }} className="flex">
            <CategoryIcon icon={c.icon} className="size-4" />
          </span>
          {c.shortName}
        </button>
      ))}
    </div>
  );
}
