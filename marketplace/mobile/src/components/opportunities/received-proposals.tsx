import { useState } from "react";
import { View } from "react-native";
import { formatDate, formatMoney, plural, statusLabels } from "@/domain/format";
import type { HiringProgress, OpportunityStatus, Proposal } from "@/domain/types";
import { openProfessional } from "@/lib/navigation";
import { center, colors, row, wrap } from "@/theme";
import { HScroll } from "../category";
import { VerifiedIcon } from "../professionals/professional-card";
import { errorMessage, useActivity, useShortcuts, useToast } from "../providers";
import { Check, Inbox } from "../ui/icons";
import { Avatar, Badge, Button, Card, Chip, EmptyState, Muted, Rating, T, Tap } from "../ui/primitives";
import { Sheet } from "../ui/sheet";

const steps: OpportunityStatus[] = ["aberta", "contratada", "em_andamento", "concluida"];
const nextStep: Partial<Record<OpportunityStatus, { status: HiringProgress["status"]; label: string; done: string }>> = {
  contratada: { status: "em_andamento", label: "Marcar como em andamento", done: "Serviço marcado como em andamento." },
  em_andamento: { status: "concluida", label: "Marcar como concluído", done: "Serviço marcado como concluído." },
};

const sorters = {
  preco: { label: "Menor preço", fn: (a: Proposal, b: Proposal) => a.price - b.price },
  nota: { label: "Melhor avaliação", fn: (a: Proposal, b: Proposal) => (b.professional.rating ?? 0) - (a.professional.rating ?? 0) },
  data: { label: "Começa antes", fn: (a: Proposal, b: Proposal) => a.availableDate.localeCompare(b.availableDate) },
};

export function HiringTracker({ opportunityId, status }: { opportunityId: string; status: OpportunityStatus }) {
  const { run } = useActivity();
  const notify = useToast();
  const current = steps.indexOf(status);
  const next = nextStep[status];

  return (
    <Card style={{ gap: 16 }}>
      <T heading size={16} weight="bold">Andamento da contratação</T>
      <View accessible aria-label={`Etapa ${current + 1} de ${steps.length}: ${statusLabels[status]}`} style={{ flexDirection: "row" }}>
        {steps.slice(1).map((s, i) => (
          <View key={s} style={{ position: "absolute", top: 15, left: `${(i + 0.5) * 25}%`, width: "25%", height: 2, backgroundColor: i < current ? colors.brand600 : colors.line }} />
        ))}
        {steps.map((s, i) => (
          <View key={s} style={{ flex: 1, alignItems: "center", gap: 8 }}>
            <View style={[center, { width: 32, height: 32, borderRadius: 16, backgroundColor: i <= current ? colors.brand600 : colors.canvas, borderWidth: i <= current ? 0 : 1, borderColor: colors.line }]}>
              {i < current || (s === "concluida" && i === current) ? <Check size={16} color={colors.white} /> : <T size={14} weight="bold" color={i <= current ? colors.white : colors.muted}>{i + 1}</T>}
            </View>
            <T size={11} align="center" weight={i === current ? "bold" : "regular"} color={i === current ? colors.ink : colors.muted} style={{ paddingHorizontal: 2 }}>{statusLabels[s]}</T>
          </View>
        ))}
      </View>
      {next && (
        <Button
          variant="soft"
          onPress={async () => {
            try {
              await run((r) => r.updateHiringStatus(opportunityId, next.status));
              notify(next.done);
            } catch (e) {
              notify(errorMessage(e), "error");
            }
          }}
        >
          {next.label}
        </Button>
      )}
    </Card>
  );
}

export function ReceivedProposals({ opportunityId, proposals }: { opportunityId: string; proposals: Proposal[] }) {
  const { run } = useActivity();
  const notify = useToast();
  const go = useShortcuts();
  const [sort, setSort] = useState<keyof typeof sorters>("preco");
  const [confirming, setConfirming] = useState<Proposal | null>(null);

  const decided = proposals.some((p) => p.status === "aceita");
  const cheapest = Math.min(...proposals.map((p) => p.price));
  const sorted = [...proposals].sort((a, b) => Number(b.status === "aceita") - Number(a.status === "aceita") || sorters[sort].fn(a, b));

  async function accept() {
    if (!confirming) return;
    try {
      await run((r) => r.acceptProposal(opportunityId, confirming.id));
      notify(`Proposta de ${confirming.professional.name} aceita (demonstração).`);
    } catch (e) {
      notify(errorMessage(e), "error");
    }
    setConfirming(null);
  }

  return (
    <View style={{ gap: 14 }}>
      <T heading size={18} weight="bold">Propostas recebidas ({proposals.length})</T>
      {!proposals.length ? (
        <EmptyState
          icon={Inbox}
          title="Nenhuma proposta ainda"
          description="Quando profissionais da região enviarem propostas, você poderá compará-las aqui. Enquanto isso, conheça quem atende na sua área."
          action={<Button variant="soft" onPress={() => go.professionals()}>Ver profissionais</Button>}
        />
      ) : (
        <>
          {!decided && (
            <HScroll>
              {(Object.keys(sorters) as (keyof typeof sorters)[]).map((k) => <Chip key={k} label={sorters[k].label} active={sort === k} onPress={() => setSort(k)} />)}
            </HScroll>
          )}
          {sorted.map((p) => {
            const proId = p.professional.id;
            return (
              <Card key={p.id} style={[{ gap: 12 }, p.status === "aceita" && { borderWidth: 2, borderColor: colors.success }, p.status === "recusada" && { opacity: 0.7 }]}>
                <View style={[row, { gap: 12 }]}>
                  <Avatar name={p.professional.name} src={p.professional.photo} size={48} />
                  <View style={{ flex: 1 }}>
                    <View style={[row, { gap: 4 }]}>
                      {proId ? (
                        <Tap onPress={() => openProfessional(proId)} aria-label={p.professional.name} hitSlop={8} style={{ flexShrink: 1 }}>
                          <T size={16} weight="bold">{p.professional.name}</T>
                        </Tap>
                      ) : <T size={16} weight="bold">{p.professional.name}</T>}
                      <VerifiedIcon status={p.professional.verified ? "verificado" : "nao_verificado"} />
                    </View>
                    <View style={[wrap, { alignItems: "center", columnGap: 8 }]}>
                      <Rating value={p.professional.rating} count={p.professional.reviewCount} />
                      <Muted size={12}>{plural(p.professional.completedJobs, "serviço", "serviços")}</Muted>
                    </View>
                  </View>
                </View>
                <View style={[row, { gap: 10 }]}>
                  <T size={20} weight="extrabold">{formatMoney(p.price)}</T>
                  <View>
                    {p.status === "aceita" ? <Badge tone="success" icon={Check}>Aceita</Badge>
                      : p.status === "recusada" ? <Badge>Não selecionada</Badge>
                      : p.price === cheapest && proposals.length > 1 ? <Badge tone="brand">Menor preço</Badge> : null}
                  </View>
                </View>
                <View style={{ flexDirection: "row", gap: 12, borderRadius: 16, backgroundColor: colors.canvas, padding: 12 }}>
                  <View style={{ flex: 1 }}><Muted size={12}>Prazo</Muted><T size={14} weight="semibold">{p.duration}</T></View>
                  <View style={{ flex: 1 }}><Muted size={12}>Pode começar em</Muted><T size={14} weight="semibold">{formatDate(p.availableDate)}</T></View>
                </View>
                <T size={14} style={{ lineHeight: 22 }}>{p.description}</T>
                {!!p.message && <Muted style={{ borderLeftWidth: 2, borderLeftColor: colors.brand200, paddingLeft: 12 }}>“{p.message}”</Muted>}
                <View style={[wrap, { gap: 8, marginTop: 4 }]}>
                  {!decided && <Button onPress={() => setConfirming(p)} label={`Aceitar proposta de ${p.professional.name}`}>Aceitar proposta</Button>}
                  {proId && <Button variant="secondary" onPress={() => openProfessional(proId)}>Ver perfil</Button>}
                </View>
              </Card>
            );
          })}
        </>
      )}
      <Sheet
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title="Aceitar esta proposta?"
        footer={
          <>
            <Button variant="secondary" style={{ flex: 1 }} onPress={() => setConfirming(null)}>Cancelar</Button>
            <Button style={{ flex: 1 }} onPress={accept}>Confirmar</Button>
          </>
        }
      >
        {confirming && (
          <Muted size={15} style={{ lineHeight: 24 }}>
            Você vai contratar <T weight="bold">{confirming.professional.name}</T> por <T weight="bold">{formatMoney(confirming.price)}</T>. As outras propostas serão recusadas e o endereço completo ficará visível para esse profissional. Nesta demonstração, ninguém é notificado.
          </Muted>
        )}
      </Sheet>
    </View>
  );
}
