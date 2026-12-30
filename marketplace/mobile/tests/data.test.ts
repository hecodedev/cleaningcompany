/// <reference types="node" />
import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createMockActivityRepository } from "@/data/mock/activity-repository";
import { createMockCatalogRepository } from "@/data/mock/catalog-repository";
import { applyHiring, mergeOpportunities } from "@/domain/activity";

const repo = createMockCatalogRepository(() => "2026-12-30");
const hasImage = (url: string) => existsSync(path.join(__dirname, "../assets", url));

function memoryRepo() {
  const store = new Map<string, string>();
  return createMockActivityRepository(() => ({ getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) }));
}

describe("catálogo de demonstração", () => {
  it("tem referências e imagens válidas", async () => {
    const cats = new Set((await repo.listCategories()).map((c) => c.id));
    const areas = new Set((await repo.listNeighborhoods()).map((n) => n.id));
    for (const c of cats) {
      expect((await repo.listProfessionals()).some((p) => p.categoryIds.includes(c))).toBe(true);
    }
    for (const s of await repo.listProfessionals()) {
      const p = (await repo.getProfessional(s.id))!;
      expect(p.categoryIds.every((c) => cats.has(c))).toBe(true);
      expect(p.neighborhoodIds.every((n) => areas.has(n))).toBe(true);
      expect([p.photo, ...p.portfolio.map((f) => f.url)].every(hasImage)).toBe(true);
      expect(p.reviews.every((r) => r.hiringId)).toBe(true);
    }
    for (const o of await repo.listOpportunities()) {
      expect(cats.has(o.categoryId)).toBe(true);
      expect(o.photos.every((f) => hasImage(f.url))).toBe(true);
    }
  });

  it("não expõe dados privados de terceiros", async () => {
    for (const o of await repo.listOpportunities()) {
      expect(JSON.stringify(o)).not.toContain("Rua Exemplo");
      if (!o.isMine) {
        expect(await repo.getPrivateData(o.id)).toBeNull();
        expect(await repo.listReceivedProposals(o.id)).toHaveLength(0);
      } else {
        expect(await repo.listReceivedProposals(o.id)).toHaveLength(o.proposalCount);
      }
    }
  });
});

describe("ações do usuário", () => {
  it("publica mantendo o endereço fora do objeto público", async () => {
    const activity = memoryRepo();
    const area = await repo.getDefaultNeighborhood();
    const o = await activity.publishOpportunity({
      categoryId: "pintores", title: "Pintura", description: "x", photos: [], neighborhoodId: area.id,
      approx: area.center, fullAddress: "Rua Secreta, 1", startDate: "2027-01-01", duration: "1 dia",
      budget: { type: "orcamento" }, professionalsNeeded: 1,
    }, area);
    expect(JSON.stringify(o)).not.toContain("Secreta");
    const state = await activity.load();
    expect(state.privateData[0].fullAddress).toBe("Rua Secreta, 1");
    expect(mergeOpportunities([], state)).toHaveLength(1);
  });

  it("impede proposta duplicada e permite retirar", async () => {
    const activity = memoryRepo();
    const input = { opportunityId: "a", price: 100, duration: "1 dia", availableDate: "2027-01-01", description: "x", message: "" };
    const p = await activity.sendProposal(input);
    await expect(activity.sendProposal(input)).rejects.toThrow();
    await activity.withdrawProposal(p.id);
    expect((await activity.load()).sentProposals).toHaveLength(0);
  });

  it("respeita a ordem dos status da contratação", async () => {
    const activity = memoryRepo();
    const proposals = await repo.listReceivedProposals("pintura-apartamento");
    await activity.acceptProposal("pintura-apartamento", proposals[0].id);
    await expect(activity.acceptProposal("pintura-apartamento", proposals[1].id)).rejects.toThrow();
    await expect(activity.updateHiringStatus("pintura-apartamento", "concluida")).rejects.toThrow();
    await activity.updateHiringStatus("pintura-apartamento", "em_andamento");
    expect(applyHiring(proposals, proposals[0].id).map((p) => p.status)).toEqual(["aceita", "recusada", "recusada"]);
  });
});
