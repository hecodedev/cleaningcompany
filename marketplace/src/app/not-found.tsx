import { MapPinOff } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/primitives";

export default function NotFound() {
  return (
    <div className="container-page max-w-xl py-12">
      <h1 className="sr-only">Página não encontrada</h1>
      <EmptyState
        icon={MapPinOff}
        title="Página não encontrada"
        description="O endereço pode estar incorreto ou o conteúdo não está mais disponível."
        action={<ButtonLink href="/">Voltar ao início</ButtonLink>}
      />
    </div>
  );
}
