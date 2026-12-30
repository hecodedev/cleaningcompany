"use client";

import { ImagePlus, X } from "lucide-react";
import { useRef, useState } from "react";
import { FieldError } from "@/components/ui/field";
import { Photo as Img } from "@/components/ui/primitives";
import type { Photo } from "@/domain/types";
import { MAX_PHOTOS } from "@/domain/validation";

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

/** Reduz a imagem e descarta metadados (como a localização GPS da foto). */
async function compress(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.72);
}

export function PhotoUpload({ photos, onChange }: { photos: Photo[]; onChange: (p: Photo[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function add(files: File[]) {
    setError(undefined);
    const room = MAX_PHOTOS - photos.length;
    const problems: string[] = [];
    const valid = files.filter((f) => {
      if (!ACCEPTED.includes(f.type)) problems.push("Use imagens JPG, PNG ou WebP.");
      else if (f.size > MAX_BYTES) problems.push("Cada foto pode ter até 10 MB.");
      else return true;
      return false;
    });
    if (valid.length > room) problems.push(`Você pode adicionar até ${MAX_PHOTOS} fotos.`);

    setBusy(true);
    const added: Photo[] = [];
    for (const f of valid.slice(0, room)) {
      try {
        added.push({ url: await compress(f), alt: "Foto do serviço" });
      } catch {
        problems.push("Não foi possível ler uma das imagens.");
      }
    }
    setBusy(false);
    if (added.length) onChange([...photos, ...added].map((p, i) => ({ ...p, alt: `Foto ${i + 1} do serviço` })));
    if (problems.length) setError([...new Set(problems)].join(" "));
  }

  return (
    <div>
      <p className="text-sm font-semibold">Fotos <span className="font-normal text-muted">(opcional)</span></p>
      <p id="photos-hint" className="mt-0.5 mb-3 text-sm text-muted">Até {MAX_PHOTOS} fotos. Evite mostrar fachada, número da casa ou pessoas.</p>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {photos.map((p, i) => (
          <li key={i} className="relative aspect-square overflow-hidden rounded-2xl bg-line">
            <Img src={p.url} alt={p.alt} sizes="140px" />
            <button
              type="button"
              aria-label={`Remover foto ${i + 1}`}
              onClick={() => { setError(undefined); onChange(photos.filter((_, k) => k !== i)); }}
              className="absolute top-1 right-1 grid size-9 place-items-center rounded-full bg-ink/75 text-white hover:bg-ink"
            >
              <X className="size-4" aria-hidden />
            </button>
          </li>
        ))}
        {photos.length < MAX_PHOTOS && (
          <li>
            <button
              type="button"
              id="photos"
              disabled={busy}
              aria-describedby="photos-hint"
              onClick={() => input.current?.click()}
              className="flex aspect-square w-full flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/50 p-2 text-xs font-semibold text-brand-700 transition hover:bg-brand-50"
            >
              <ImagePlus className="size-6" aria-hidden />
              {busy ? "Carregando…" : "Adicionar"}
            </button>
          </li>
        )}
      </ul>
      <input
        ref={input}
        type="file"
        accept={ACCEPTED.join(",")}
        multiple
        hidden
        data-testid="photo-input"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) add(files);
        }}
      />
      <div aria-live="polite"><FieldError id="photos" error={error} /></div>
    </div>
  );
}
