import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { CategoryTag, CategoryTile } from "@/components/category";
import { DetailScreen } from "@/components/layout/screen";
import { MapView } from "@/components/map/map-view";
import { ProposalSheet } from "@/components/opportunities/proposal-form";
import { HiringTracker, ReceivedProposals } from "@/components/opportunities/received-proposals";
import { errorMessage, LoadError, useActivity, useCatalog, useShortcuts, useToast } from "@/components/providers";
import { PhotoGrid } from "@/components/ui/gallery";
import { CalendarDays, CircleCheck, Clock, Lock, MapPin, SearchX, Send, Users, type LucideIcon } from "@/components/ui/icons";
import { Avatar, Badge, Button, Card, EmptyState, IconText, KeyValue, Loading, Muted, T } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/sheet";
import { applyActivity, applyHiring } from "@/domain/activity";
import { formatBudget, formatDate, formatDistance, formatLongDate, formatMoney, formatRelativePast, plural } from "@/domain/format";
import { distanceKm } from "@/domain/geo";
import { useQuery } from "@/lib/use-query";
import { catalog } from "@/services";
import { center, colors, divider, row, wrap } from "@/theme";

function Fact({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <View style={{ width: "47%", gap: 8 }}>
      <View style={[center, { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.brand50 }]}>
        <Icon size={20} color={colors.brand600} />
      </View>
      <View>
        <Muted size={12}>{label}</Muted>
        <T size={14} weight="semibold">{value}</T>
      </View>
    </View>
  );
}

export default function OpportunityRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { categoryById, origin, today } = useCatalog();
  const { state, run } = useActivity();
  const notify = useToast();
  const go = useShortcuts();
  const [formOpen, setFormOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  const query = useQuery(id, async () => {
    const [opportunity, proposals, privateData] = await Promise.all([catalog.getOpportunity(id), catalog.listReceivedProposals(id), catalog.getPrivateData(id)]);
    return { opportunity, proposals, privateData };
  });

  if (query.error) return <DetailScreen fallback="/oportunidades"><LoadError retry={query.retry} /></DetailScreen>;
  if (!query.data) return <DetailScreen fallback="/oportunidades"><Loading /></DetailScreen>;

  const { opportunity, proposals, privateData } = query.data;
  const base = opportunity ?? state.published.find((o) => o.id === id);
  if (!base) {
    return (
      <DetailScreen fallback="/oportunidades">
        <EmptyState icon={SearchX} title="Oportunidade não encontrada" description="Os serviços publicados na demonstração ficam salvos apenas no aparelho em que foram criados." action={<Button onPress={() => go.opportunities()}>Ver oportunidades</Button>} />
      </DetailScreen>
    );
  }

  const o = applyActivity(base, state);
  const category = categoryById.get(o.categoryId)!;
  const address = (privateData ?? state.privateData.find((d) => d.opportunityId === id))?.fullAddress;
  const sent = state.sentProposals.find((p) => p.opportunityId === id);
  const received = applyHiring(proposals, state.hirings[id]?.acceptedProposalId);

  async function withdraw() {
    if (!sent) return;
    try {
      await run((r) => r.withdrawProposal(sent.id));
      notify("Proposta retirada.");
    } catch (e) {
      notify(errorMessage(e), "error");
    }
    setWithdrawOpen(false);
  }

  return (
    <DetailScreen title="Detalhes da oportunidade" fallback="/oportunidades">
      <Card style={{ gap: 16 }}>
        <View style={[row, { gap: 12 }]}>
          <CategoryTile category={category} />
          <View style={{ flex: 1, gap: 2 }}>
            <CategoryTag category={category} />
            <Muted size={12}>Publicado: {formatRelativePast(o.publishedAt, today).toLowerCase()}</Muted>
          </View>
          {o.isMine && <View><Badge tone="brand">Seu anúncio</Badge></View>}
        </View>
        <T heading size={24} weight="extrabold">{o.title}</T>
        <View style={[wrap, { justifyContent: "space-between", rowGap: 16, marginTop: 4 }]}>
          <Fact icon={MapPin} label={o.location.region} value={o.location.neighborhood} />
          <Fact icon={CalendarDays} label="Início desejado" value={formatLongDate(o.startDate)} />
          <Fact icon={Clock} label="Prazo estimado" value={o.duration} />
          <Fact icon={Users} label="Profissionais" value={plural(o.professionalsNeeded, "profissional", "profissionais")} />
        </View>
      </Card>

      <Card style={{ gap: 12 }}>
        <View style={{ gap: 2 }}>
          <Muted>Orçamento</Muted>
          <T size={24} weight="extrabold" color={colors.brand700}>{formatBudget(o.budget)}</T>
          {o.budget.type === "orcamento" && <Muted>O cliente quer receber orçamentos dos profissionais.</Muted>}
        </View>
        <IconText icon={Send} size={14}>
          {o.isMine ? plural(o.proposalCount, "proposta recebida", "propostas recebidas") : plural(o.proposalCount, "proposta enviada", "propostas enviadas")}
        </IconText>
        {!o.isMine && !sent && <Button size="lg" style={{ marginTop: 6 }} onPress={() => setFormOpen(true)}>Enviar proposta</Button>}
        {sent && (
          <View style={{ marginTop: 6, borderRadius: 16, backgroundColor: colors.successSoft, padding: 16, gap: 8 }}>
            <IconText icon={CircleCheck} size={16} weight="bold" color={colors.success}>Proposta enviada</IconText>
            <Muted style={{ marginBottom: 4 }}>Aguardando resposta do cliente.</Muted>
            <KeyValue label="Seu preço" value={formatMoney(sent.price)} />
            <KeyValue label="Prazo" value={sent.duration} />
            <KeyValue label="Disponível em" value={formatDate(sent.availableDate)} />
            <T size={14} style={{ marginTop: 4 }}>{sent.description}</T>
            <Button variant="secondary" size="sm" style={{ marginTop: 8 }} onPress={() => setWithdrawOpen(true)}>Retirar proposta</Button>
          </View>
        )}
      </Card>

      {o.isMine && <HiringTracker opportunityId={id} status={o.status} />}
      {o.isMine && <ReceivedProposals opportunityId={id} proposals={received} />}

      <Card style={{ gap: 10 }}>
        <T heading size={18} weight="bold">Sobre o serviço</T>
        <Muted size={15} style={{ lineHeight: 24 }}>{o.description}</Muted>
        {o.photos.length > 0 && (
          <>
            <T heading size={18} weight="bold" style={{ marginTop: 12 }}>Fotos</T>
            <PhotoGrid photos={o.photos} />
          </>
        )}
        {!o.isMine && (
          <View style={[row, divider, { gap: 12, marginTop: 12, paddingTop: 18 }]}>
            <Avatar name={o.clientName} />
            <View>
              <Muted size={12}>Publicado por</Muted>
              <T weight="semibold">{o.clientName}</T>
            </View>
          </View>
        )}
      </Card>

      <Card style={{ gap: 14 }}>
        <View style={{ gap: 4 }}>
          <T heading size={18} weight="bold">Localização aproximada</T>
          <Muted>{o.location.neighborhood}, {o.location.region} · {formatDistance(distanceKm(origin.center, o.location.approx))} de {origin.name}</Muted>
        </View>
        <MapView style={{ height: 256, borderRadius: 16 }} label={`Área aproximada em ${o.location.neighborhood}`} center={o.location.approx} zoom={14} area={o.location.approx} preview />
        <View style={{ flexDirection: "row", gap: 12, borderRadius: 16, backgroundColor: colors.canvas, padding: 16 }}>
          <Lock size={16} color={colors.brand600} style={{ marginTop: 2 }} />
          {o.isMine ? (
            <View style={{ flex: 1, gap: 2 }}>
              <T size={14} weight="semibold">{address || "Endereço completo não informado"}</T>
              <Muted>{o.status === "aberta" ? "Privado. Só você vê este endereço até confirmar a contratação." : "Visível apenas para você e para o profissional contratado."}</Muted>
            </View>
          ) : (
            <Muted style={{ flex: 1 }}>O endereço completo é liberado somente depois que a contratação é confirmada.</Muted>
          )}
        </View>
      </Card>

      <ProposalSheet opportunity={o} open={formOpen} onClose={() => setFormOpen(false)} />
      <Sheet
        open={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        title="Retirar proposta?"
        footer={
          <>
            <Button variant="secondary" style={{ flex: 1 }} onPress={() => setWithdrawOpen(false)}>Manter</Button>
            <Button variant="danger" style={{ flex: 1 }} onPress={withdraw}>Retirar</Button>
          </>
        }
      >
        <Muted size={15}>Sua proposta deixará de aparecer para o cliente. Você poderá enviar outra depois.</Muted>
      </Sheet>
    </DetailScreen>
  );
}
