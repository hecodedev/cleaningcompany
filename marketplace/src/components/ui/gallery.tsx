"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import type { Photo as PhotoData } from "@/domain/types";
import { iconButtonClass } from "./button";
import { Dialog } from "./dialog";
import { Photo } from "./primitives";

export function PhotoGrid({ photos, className = "grid-cols-2 sm:grid-cols-3" }: { photos: PhotoData[]; className?: string }) {
  const [index, setIndex] = useState<number | null>(null);
  const current = index === null ? null : photos[index];
  const move = (step: number) => setIndex((i) => (i === null ? i : (i + step + photos.length) % photos.length));

  return (
    <>
      <ul className={`grid gap-3 ${className}`}>
        {photos.map((p, i) => (
          <li key={p.url + i}>
            <button
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Ampliar foto: ${p.alt}`}
              className="group relative block aspect-[4/3] w-full overflow-hidden rounded-2xl bg-line"
            >
              <Photo src={p.url} alt={p.alt} sizes="(min-width: 768px) 280px, 50vw" className="transition duration-300 group-hover:scale-105" />
            </button>
          </li>
        ))}
      </ul>
      <Dialog open={current !== null} onClose={() => setIndex(null)} title={index === null ? "Foto" : `Foto ${index + 1} de ${photos.length}`} wide>
        {current && (
          <div
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") move(1);
              if (e.key === "ArrowLeft") move(-1);
            }}
          >
            <div className="relative aspect-[4/3] max-h-[60dvh] w-full overflow-hidden rounded-2xl bg-ink">
              <Photo src={current.url} alt={current.alt} sizes="(min-width: 768px) 720px, 100vw" className="object-contain!" />
            </div>
            <div className="mt-4 flex items-center justify-between gap-3">
              {photos.length > 1 && (
                <button type="button" className={iconButtonClass} onClick={() => move(-1)} aria-label="Foto anterior">
                  <ChevronLeft className="size-5" aria-hidden />
                </button>
              )}
              <p className="flex-1 text-center text-sm text-muted" aria-live="polite">{current.alt}</p>
              {photos.length > 1 && (
                <button type="button" className={iconButtonClass} onClick={() => move(1)} aria-label="Próxima foto">
                  <ChevronRight className="size-5" aria-hidden />
                </button>
              )}
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}
