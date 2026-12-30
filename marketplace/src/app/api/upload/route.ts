import { NextResponse, type NextRequest } from "next/server";
import { AppError } from "@/domain/errors";
import { buckets, isBucket } from "@/domain/files";
import { getApi, getUser, isLive, requestOrigin, runtimeConfig } from "@/server/supabase";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: NextRequest) {
  const config = await runtimeConfig();
  if (!(await isLive()) || config.mode !== "live") return fail("Envio indisponível no modo demonstração.", 404);

  // Proteção contra envio forjado por outro site.
  const origin = request.headers.get("origin");
  const allowed = [config.siteUrl, await requestOrigin()];
  if (!origin || !allowed.includes(origin)) return fail("Origem não permitida.", 403);

  const bucket = request.nextUrl.searchParams.get("bucket");
  if (!isBucket(bucket)) return fail("Destino inválido.", 400);

  const user = await getUser();
  if (!user) return fail("Sua sessão expirou. Entre novamente.", 401);

  const max = buckets[bucket].maxBytes;
  const tooBig = `O arquivo pode ter até ${max / 1024 / 1024} MB.`;
  if (Number(request.headers.get("content-length") ?? 0) > max) return fail(tooBig, 413);

  // Lê o corpo com limite, mesmo sem Content-Length.
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = request.body?.getReader();
  if (!reader) return fail("O arquivo está vazio.", 400);
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      return fail(tooBig, 413);
    }
    chunks.push(value);
  }

  try {
    return NextResponse.json(await (await getApi()).upload(user.id, bucket, new Uint8Array(Buffer.concat(chunks))));
  } catch (e) {
    if (e instanceof AppError) return fail(e.message, 400);
    console.error("[upload]", e);
    return fail("Não foi possível enviar o arquivo.", 500);
  }
}
