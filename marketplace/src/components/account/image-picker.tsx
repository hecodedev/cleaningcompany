"use client";

import { ImagePlus } from "lucide-react";
import { useRef, useState } from "react";
import { errorMessage, useToast } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { compressImage, uploadFile, uploadImage } from "@/data/upload";
import { buckets, type Bucket } from "@/domain/files";

const MAX_SOURCE = 10 * 1024 * 1024;

/** Seleciona, comprime e envia arquivos, chamando onUploaded com cada caminho. */
export function ImagePicker({ bucket, label, onUploaded, limit = 1, maxSide = 1280, success }: {
  bucket: Bucket; label: string; onUploaded: (path: string) => Promise<unknown>; limit?: number; maxSide?: number; success: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const notify = useToast();
  const types: readonly string[] = buckets[bucket].types;

  async function handle(files: File[]) {
    setError(undefined);
    setBusy(true);
    let sent = 0;
    try {
      if (files.length > limit) setError(`Só é possível adicionar mais ${limit}.`);
      for (const f of files.slice(0, limit)) {
        if (!types.includes(f.type)) throw new Error(types.includes("application/pdf") ? "Use imagens JPG, PNG, WebP ou PDF." : "Use imagens JPG, PNG ou WebP.");
        if (f.size > MAX_SOURCE) throw new Error("Cada arquivo pode ter até 10 MB.");
        let up;
        if (f.type === "application/pdf") up = await uploadFile(bucket, f);
        else {
          const data = await compressImage(f, maxSide, 0.82).catch(() => { throw new Error("Não foi possível ler esta imagem."); });
          up = await uploadImage(bucket, data);
        }
        await onUploaded(up.path);
        sent++;
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
      if (sent) notify(success);
    }
  }

  return (
    <div>
      <Button variant="soft" disabled={busy || limit <= 0} onClick={() => input.current?.click()}>
        <ImagePlus className="size-4" aria-hidden />{busy ? "Enviando…" : label}
      </Button>
      <input ref={input} type="file" hidden accept={types.join(",")} multiple={limit > 1} data-testid={`upload-${bucket}`}
        onChange={(e) => { const files = Array.from(e.target.files ?? []); e.target.value = ""; if (files.length) handle(files); }} />
      <div aria-live="polite"><FieldError id={`upload-${bucket}`} error={error} /></div>
    </div>
  );
}
