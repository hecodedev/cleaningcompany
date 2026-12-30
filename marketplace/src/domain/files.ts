/** Regras de upload. Os mesmos limites estão nos buckets (migration 07). */

const MB = 1024 * 1024;
const IMAGES = ["image/jpeg", "image/png", "image/webp"];

export const buckets = {
  avatars: { maxBytes: 2 * MB, types: IMAGES, isPublic: true },
  portfolio: { maxBytes: 5 * MB, types: IMAGES, isPublic: true },
  "opportunity-photos": { maxBytes: 5 * MB, types: IMAGES, isPublic: true },
  "identity-documents": { maxBytes: 5 * MB, types: [...IMAGES, "application/pdf"], isPublic: false },
} as const satisfies Record<string, { maxBytes: number; types: readonly string[]; isPublic: boolean }>;

export type Bucket = keyof typeof buckets;
export const isBucket = (v: unknown): v is Bucket => typeof v === "string" && Object.hasOwn(buckets, v);

const extensions: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf",
};

const ascii = (b: Uint8Array, start: number, len: number) => String.fromCharCode(...b.subarray(start, start + len));

/** Identifica o tipo pelo conteúdo, sem confiar no nome ou no cabeçalho enviado. */
export function sniffType(b: Uint8Array): string | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if ([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return "image/png";
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") return "image/webp";
  if (ascii(b, 0, 5) === "%PDF-") return "application/pdf";
  return null;
}

export function checkFile(bucket: Bucket, type: string | null, size: number): string | null {
  const rule = buckets[bucket];
  if (!type || !(rule.types as readonly string[]).includes(type)) {
    return bucket === "identity-documents" ? "Use imagens JPG, PNG, WebP ou PDF." : "Use imagens JPG, PNG ou WebP.";
  }
  if (size <= 0) return "O arquivo está vazio.";
  if (size > rule.maxBytes) return `O arquivo pode ter até ${rule.maxBytes / MB} MB.`;
  return null;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

function stripJpeg(b: Uint8Array): Uint8Array | null {
  const parts = [b.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1];
    if (marker === 0xff) { i++; continue; }
    if (marker === 0xda) {
      // Mantém os dados da imagem até o último marcador de fim.
      let end = b.length;
      while (end > i + 2 && !(b[end - 2] === 0xff && b[end - 1] === 0xd9)) end--;
      if (end <= i + 2) return null;
      parts.push(b.subarray(i, end));
      return concat(parts);
    }
    const len = (b[i + 2] << 8) | b[i + 3];
    if (len < 2 || i + 2 + len > b.length) return null;
    // Preserva JFIF (APP0), perfil de cor (APP2) e Adobe (APP14). Descarta EXIF, XMP e comentários.
    const drop = marker === 0xfe || (marker >= 0xe1 && marker <= 0xef && marker !== 0xe2 && marker !== 0xee);
    if (!drop) parts.push(b.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  return null;
}

function stripPng(b: Uint8Array): Uint8Array | null {
  const parts = [b.subarray(0, 8)];
  const v = view(b);
  let i = 8;
  while (i + 12 <= b.length) {
    const len = v.getUint32(i);
    const type = ascii(b, i + 4, 4);
    const end = i + 12 + len;
    if (end > b.length) return null;
    if (!["eXIf", "tEXt", "zTXt", "iTXt", "tIME"].includes(type)) parts.push(b.subarray(i, end));
    if (type === "IEND") return concat(parts);
    i = end;
  }
  return null;
}

function stripWebp(b: Uint8Array): Uint8Array | null {
  const parts: Uint8Array[] = [b.slice(0, 12)];
  const v = view(b);
  let i = 12;
  while (i + 8 <= b.length) {
    const type = ascii(b, i, 4);
    const len = v.getUint32(i + 4, true);
    if (i + 8 + len > b.length) return null;
    const end = Math.min(b.length, i + 8 + len + (len % 2));
    if (type !== "EXIF" && type !== "XMP ") {
      const chunk = b.slice(i, end);
      if (type === "VP8X" && len >= 1) chunk[8] &= ~0x0c;
      parts.push(chunk);
    }
    i = end;
  }
  if (parts.length < 2) return null;
  const out = concat(parts);
  view(out).setUint32(4, out.length - 8, true);
  return out;
}

export type PreparedFile = { ok: true; bytes: Uint8Array; type: string; ext: string } | { ok: false; error: string };

/** Valida o arquivo e remove metadados (como GPS) das imagens públicas. */
export function prepareFile(bucket: Bucket, bytes: Uint8Array): PreparedFile {
  const type = sniffType(bytes);
  const error = checkFile(bucket, type, bytes.length);
  if (error || !type) return { ok: false, error: error ?? "Arquivo inválido." };
  let clean: Uint8Array | null = bytes;
  if (buckets[bucket].isPublic) {
    clean = type === "image/jpeg" ? stripJpeg(bytes) : type === "image/png" ? stripPng(bytes) : stripWebp(bytes);
  }
  if (!clean) return { ok: false, error: "Não foi possível ler esta imagem." };
  return { ok: true, bytes: clean, type, ext: extensions[type] };
}
