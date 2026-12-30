import { openTab } from "@/lib/navigation";
import { MapPinOff } from "../ui/icons";
import { Button, EmptyState } from "../ui/primitives";
import { DetailScreen } from "./screen";

export function NotFound() {
  return (
    <DetailScreen>
      <EmptyState icon={MapPinOff} title="Página não encontrada" description="O endereço pode estar incorreto ou o conteúdo não está mais disponível." action={<Button onPress={() => openTab("/")}>Voltar ao início</Button>} />
    </DetailScreen>
  );
}
