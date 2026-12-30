import { MAX_PHOTOS } from "@/domain/validation";

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const MAX_PHOTO_SIDE = 900;
// HEIC é o formato padrão de câmeras de iPhone e de alguns Android; tudo vira JPEG ao comprimir.
const ACCEPTED = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/heic", "image/heif"];

export interface PickedPhoto {
  uri: string;
  width: number;
  height: number;
  mimeType?: string;
  fileSize?: number;
}

export function selectPhotos<T extends PickedPhoto>(files: T[], current: number): { accepted: T[]; problems: string[] } {
  const room = Math.max(0, MAX_PHOTOS - current);
  const problems = new Set<string>();
  const valid = files.filter((f) => {
    if (f.mimeType && !ACCEPTED.includes(f.mimeType.toLowerCase())) problems.add("Use imagens JPG, PNG, WebP ou HEIC.");
    else if (f.fileSize && f.fileSize > MAX_PHOTO_BYTES) problems.add("Cada foto pode ter até 10 MB.");
    else return true;
    return false;
  });
  if (valid.length > room) problems.add(`Você pode adicionar até ${MAX_PHOTOS} fotos.`);
  return { accepted: valid.slice(0, room), problems: [...problems] };
}

export function resizeTarget(width: number, height: number): { width: number; height: number } | null {
  const scale = MAX_PHOTO_SIDE / Math.max(width, height);
  if (!(scale < 1)) return null;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}
