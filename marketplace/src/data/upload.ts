import { checkFile, type Bucket } from "@/domain/files";

export async function uploadFile(bucket: Bucket, file: Blob): Promise<{ path: string; url: string | null }> {
  const problem = checkFile(bucket, file.type, file.size);
  if (problem) throw new Error(problem);
  let res: Response;
  try {
    res = await fetch(`/api/upload?bucket=${bucket}`, { method: "POST", body: file, headers: { "Content-Type": file.type } });
  } catch {
    throw new Error("Falha de conexão ao enviar o arquivo.");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "Não foi possível enviar o arquivo.");
  return body;
}

export async function uploadImage(bucket: Bucket, dataUrl: string) {
  const [head, b64] = dataUrl.split(",");
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return uploadFile(bucket, new Blob([bytes], { type: head.slice(5, head.indexOf(";")) }));
}

/** Reduz a imagem e descarta metadados (como a localização GPS da foto). */
export async function compressImage(file: File, maxSide = 900, quality = 0.72): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", quality);
}
