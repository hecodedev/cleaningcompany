import { NextResponse, type NextRequest } from "next/server";
import { getAuth, isLive } from "@/server/supabase";

export async function GET(request: NextRequest) {
  const target = (await isLive()) ? await (await getAuth()).confirm(request.nextUrl.searchParams) : "/";
  // Destino relativo: preserva o host usado pelo navegador.
  return new NextResponse(null, { status: 303, headers: { Location: target, "Cache-Control": "no-store" } });
}
