"use client";

import { CloudOff } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/primitives";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="container-page max-w-xl py-12" role="alert">
      <h1 className="sr-only">Erro ao carregar</h1>
      <EmptyState
        icon={CloudOff}
        title="Não foi possível carregar esta página"
        description="O serviço pode estar temporariamente indisponível. Tente novamente em instantes."
        action={<><Button onClick={() => retry()}>Tentar novamente</Button><ButtonLink href="/" variant="secondary">Ir para o início</ButtonLink></>}
      />
    </div>
  );
}
