import type { Metadata } from "next";
import { DemoOnly, ResetForm } from "@/components/account/auth-forms";
import { requireViewer } from "@/server/supabase";

export const metadata: Metadata = { title: "Nova senha" };

export default async function ResetPage() {
  return (await requireViewer("/redefinir-senha")) ? <ResetForm /> : <DemoOnly />;
}
