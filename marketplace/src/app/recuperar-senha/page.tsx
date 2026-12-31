import type { Metadata } from "next";
import { DemoOnly, RecoverForm } from "@/components/account/auth-forms";
import { isLive } from "@/server/supabase";

export const metadata: Metadata = { title: "Recuperar senha" };

export default async function RecoverPage() {
  return (await isLive()) ? <RecoverForm /> : <DemoOnly />;
}
