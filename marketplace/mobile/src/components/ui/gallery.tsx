import { useState } from "react";
import { View } from "react-native";
import type { Photo as PhotoData } from "@/domain/types";
import { colors, row, wrap } from "@/theme";
import { ChevronLeft, ChevronRight } from "./icons";
import { IconButton, Muted, Photo, Tap } from "./primitives";
import { Sheet } from "./sheet";

export function PhotoGrid({ photos, columns = 2 }: { photos: PhotoData[]; columns?: 2 | 3 }) {
  const [index, setIndex] = useState<number | null>(null);
  const current = index === null ? null : photos[index];
  const move = (step: number) => setIndex((i) => (i === null ? i : (i + step + photos.length) % photos.length));

  return (
    <>
      <View style={[wrap, { gap: 10 }]}>
        {photos.map((p, i) => (
          <Tap key={i} onPress={() => setIndex(i)} aria-label={`Ampliar foto: ${p.alt}`} style={{ width: columns === 3 ? "31%" : "48%", aspectRatio: 4 / 3, borderRadius: 16, overflow: "hidden", backgroundColor: colors.line }}>
            <Photo src={p.url} />
          </Tap>
        ))}
      </View>
      <Sheet open={!!current} onClose={() => setIndex(null)} title={index === null ? "Foto" : `Foto ${index + 1} de ${photos.length}`}>
        {current && (
          <>
            <View style={{ aspectRatio: 4 / 3, borderRadius: 16, overflow: "hidden", backgroundColor: colors.ink }}>
              <Photo src={current.url} alt={current.alt} contain />
            </View>
            <View style={[row, { gap: 12, marginTop: 16 }]}>
              {photos.length > 1 && <IconButton icon={ChevronLeft} label="Foto anterior" onPress={() => move(-1)} />}
              <Muted align="center" aria-live="polite" style={{ flex: 1 }}>{current.alt}</Muted>
              {photos.length > 1 && <IconButton icon={ChevronRight} label="Próxima foto" onPress={() => move(1)} />}
            </View>
          </>
        )}
      </Sheet>
    </>
  );
}
