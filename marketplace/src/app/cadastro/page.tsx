import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DemoOnly, SignUpForm } from "@/components/account/auth-forms";
import { safeNext } from "@/domain/backend";
import { getViewer, isLive } from "@/server/supabase";

export const metadata: Metadata = { title: "Criar conta" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (!(await isLive())) return <DemoOnly />;
  const { next } = await searchParams;
  if (await getViewer()) redirect(safeNext(next));
  return <SignUpForm next={next ? safeNext(next) : undefined} />;
}
