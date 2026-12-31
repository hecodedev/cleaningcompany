import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DemoOnly, SignInForm } from "@/components/account/auth-forms";
import { safeNext } from "@/domain/backend";
import { getViewer, isLive } from "@/server/supabase";

export const metadata: Metadata = { title: "Entrar" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; erro?: string }> }) {
  if (!(await isLive())) return <DemoOnly />;
  const { next, erro } = await searchParams;
  if (await getViewer()) redirect(safeNext(next));
  return <SignInForm next={next ? safeNext(next) : undefined} linkError={erro === "link"} />;
}
