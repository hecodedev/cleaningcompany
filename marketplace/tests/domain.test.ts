import { describe, expect, it } from "vitest";
import { createMockCatalogRepository } from "@/data/mock/catalog-repository";
import { emptyOpportunityFilters, emptyProfessionalFilters, filterOpportunities, filterProfessionals, withDistance } from "@/domain/filters";
import { addDays, formatBudget, parseMoney, todayIso } from "@/domain/format";
import { approximate, distanceKm } from "@/domain/geo";
import { validateOpportunity, validateProposal, type OpportunityForm } from "@/domain/validation";

const today = "2026-12-30";
const repo = createMockCatalogRepository(() => today);

describe("formatação e geografia", () => {
  it("interpreta valores em reais", () => {
    expect(parseMoney("350")).toBe(35000);
    expect(parseMoney("1.250,50")).toBe(125050);
    expect(parseMoney("R$ 80,5")).toBe(8050);
    expect(parseMoney("abc")).toBeNull();
    expect(parseMoney("-10")).toBeNull();
  });
  it("formata orçamento", () => {
    expect(formatBudget({ type: "orcamento" })).toBe("A combinar");
    expect(formatBudget({ type: "faixa", min: 10000, max: 20000 })).toMatch(/R\$\s100 – R\$\s200/);
  });
  it("usa o fuso de Goiânia", () => {
    expect(todayIso(new Date("2026-12-31T01:00:00Z"))).toBe("2026-12-30");
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
  });
  it("aproxima coordenadas sem afastar demais", () => {
    const exact = { lat: -16.70123, lng: -49.27111 };
    const approx = approximate(exact);
    expect(approx).not.toEqual(exact);
    expect(distanceKm(exact, approx)).toBeLessThan(0.5);
    expect(approximate(approx)).toEqual(approx);
  });
});

describe("filtros", async () => {
  const origin = await repo.getDefaultNeighborhood();
  const list = withDistance(await repo.listOpportunities(), origin.center);
  const pros = await repo.listProfessionals();
  const cats = await repo.listCategories();

  it("filtra oportunidades", () => {
    const f = (patch: object) => filterOpportunities(list, { ...emptyOpportunityFilters, ...patch }, today);
    expect(f({})).toHaveLength(list.length);
    expect(f({ categoryId: "pintores" }).every((o) => o.categoryId === "pintores")).toBe(true);
    expect(f({ maxDistanceKm: 3 }).every((o) => o.distanceKm <= 3)).toBe(true);
    expect(f({ budget: "combinar" }).every((o) => o.budget.type === "orcamento")).toBe(true);
    expect(f({ budget: "acima-5000" }).length).toBeGreaterThan(0);
    expect(f({ withinDays: 7 }).every((o) => o.startDate <= addDays(today, 7))).toBe(true);
  });

  it("busca profissionais ignorando acentos", () => {
    const f = (patch: object) => filterProfessionals(pros, { ...emptyProfessionalFilters, ...patch }, cats);
    expect(f({ query: "eletrica" }).map((p) => p.id)).toEqual(["rafael-mendes"]);
    expect(f({ query: "inexistente" })).toHaveLength(0);
    expect(f({ onlyVerified: true, onlyAvailable: true }).every((p) => p.verification === "verificado" && p.availability === "disponivel")).toBe(true);
    expect(f({ sort: "experiencia" })[0].id).toBe("antonio-batista");
  });
});

describe("validação", () => {
  const valid: OpportunityForm = {
    categoryId: "pintores", title: "Pintura da sala", description: "Preciso pintar as paredes e o teto da sala de estar.",
    photos: [], neighborhoodId: "setor-bueno", approx: { lat: -16.7, lng: -49.27 }, fullAddress: "",
    startDate: "2027-01-05", duration: "1 dia", needsQuote: false, budgetMin: "300", budgetMax: "500", professionalsNeeded: 1,
  };
  const errorsOf = (patch: Partial<OpportunityForm>) => {
    const r = validateOpportunity({ ...valid, ...patch }, today);
    return r.ok ? {} : r.errors;
  };

  it("aceita um formulário válido", () => {
    expect(validateOpportunity(valid, today).ok).toBe(true);
    expect(validateOpportunity({ ...valid, needsQuote: true, budgetMin: "", budgetMax: "" }, today).ok).toBe(true);
  });
  it("rejeita campos inválidos", () => {
    expect(errorsOf({ title: "" }).title).toBeDefined();
    expect(errorsOf({ startDate: "2026-12-01" }).startDate).toBeDefined();
    expect(errorsOf({ budgetMax: "100" }).budgetMax).toBeDefined();
    expect(errorsOf({ description: `${valid.description} Ligue (62) 99999-1234` }).description).toBeDefined();
  });
  it("valida propostas", () => {
    const p = { price: "450", duration: "1 dia", availableDate: today, description: "Inclui mão de obra e limpeza final.", message: "" };
    expect(validateProposal(p, "x", today).ok).toBe(true);
    expect(validateProposal({ ...p, price: "0" }, "x", today).ok).toBe(false);
  });
});
