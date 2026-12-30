import { useState } from "react";
import { View } from "react-native";
import type { Photo } from "@/domain/types";
import { MAX_PHOTOS } from "@/domain/validation";
import { selectPhotos } from "@/lib/photos";
import { compressPhoto, pickPhotos } from "@/services/photos";
import { center, colors, wrap } from "@/theme";
import { FieldError } from "../ui/field";
import { ImagePlus, X } from "../ui/icons";
import { Anchor } from "../ui/keyboard";
import { Muted, Photo as Img, T, Tap } from "../ui/primitives";

const cell = { width: "31%", aspectRatio: 1, borderRadius: 16 } as const;

export function PhotoUpload({ photos, onChange, onBusy }: { photos: Photo[]; onChange: (p: Photo[]) => void; onBusy: (busy: boolean) => void }) {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const setWorking = (b: boolean) => {
    setBusy(b);
    onBusy(b);
  };

  async function add() {
    setError(undefined);
    try {
      const files = await pickPhotos(MAX_PHOTOS - photos.length);
      if (!files.length) return;
      const { accepted, problems } = selectPhotos(files, photos.length);
      setWorking(true);
      const added: Photo[] = [];
      for (const f of accepted) {
        try {
          added.push({ url: await compressPhoto(f), alt: "" });
        } catch {
          problems.push("Não foi possível ler uma das imagens.");
        }
      }
      if (added.length) onChange([...photos, ...added].map((p, i) => ({ ...p, alt: `Foto ${i + 1} do serviço` })));
      if (problems.length) setError([...new Set(problems)].join(" "));
    } catch {
      setError("Não foi possível abrir a galeria. Tente novamente.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <Anchor id="photos">
      <T size={14} weight="semibold">Fotos <Muted>(opcional)</Muted></T>
      <Muted style={{ marginTop: 2, marginBottom: 12 }}>Até {MAX_PHOTOS} fotos. Evite mostrar fachada, número da casa ou pessoas.</Muted>
      <View style={[wrap, { gap: 10 }]}>
        {photos.map((p, i) => (
          <View key={i} style={[cell, { overflow: "hidden", backgroundColor: colors.line }]}>
            <Img src={p.url} alt={p.alt} />
            <Tap disabled={busy} aria-label={`Remover foto ${i + 1}`} hitSlop={6} onPress={() => { setError(undefined); onChange(photos.filter((_, k) => k !== i)); }} style={[center, { position: "absolute", top: 4, right: 4, width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(17, 26, 46, 0.75)" }]}>
              <X size={16} color={colors.white} />
            </Tap>
          </View>
        ))}
        {photos.length < MAX_PHOTOS && (
          <Tap disabled={busy} onPress={add} aria-label="Adicionar fotos" style={[cell, center, { gap: 6, borderWidth: 2, borderStyle: "dashed", borderColor: colors.brand200, backgroundColor: colors.brand50 }]}>
            <ImagePlus size={24} color={colors.brand700} />
            <T size={12} weight="semibold" color={colors.brand700}>{busy ? "Carregando…" : "Adicionar"}</T>
          </Tap>
        )}
      </View>
      <FieldError error={error} />
    </Anchor>
  );
}
