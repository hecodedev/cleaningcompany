/// <reference types="node" />
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { fitPoints, fitRadius, fromScreen, keepInside, metersToPixels, panBy, project, tileUrl, toScreen, unproject, visibleTiles } from "@/components/map/projection";
import { mapConfig } from "@/components/map/config";
import { defaultMarket, marketLabel } from "@/config/market";
import { budgetOptions } from "@/domain/filters";
import { createMockCatalogRepository } from "@/data/mock/catalog-repository";
import { emptyOpportunityFilters } from "@/domain/filters";
import { currencySymbol, formatMoney, todayIso, setRegion } from "@/domain/format";
import { monthGrid, monthOf, shiftMonth } from "@/lib/calendar";
import { extraFilterCount, hasProfessionalFilters, professionalPreset } from "@/lib/filters";
import { resizeTarget, selectPhotos } from "@/lib/photos";

const size = { width: 360, height: 500 };
const cam = { center: mapConfig.center, zoom: 12 };

describe("mapa", () => {
  it("converte coordenadas em pixels e de volta", () => {
    const back = unproject(project(cam.center, 13.4), 13.4);
    expect(back.lat).toBeCloseTo(cam.center.lat, 6);
    expect(back.lng).toBeCloseTo(cam.center.lng, 6);
    const p = toScreen(fromScreen({ x: 40, y: 90 }, cam, size), cam, size);
    expect(p.x).toBeCloseTo(40);
    expect(p.y).toBeCloseTo(90);
  });

  it("enquadra todos os marcadores e o raio de busca", async () => {
    const points = (await createMockCatalogRepository().listOpportunities()).map((o) => o.location.approx);
    const fitted = fitPoints(points, size, 36, 10, 14);
    for (const point of points) {
      const p = toScreen(point, fitted, size);
      expect(p.x).toBeGreaterThanOrEqual(35);
      expect(p.x).toBeLessThanOrEqual(325);
      expect(p.y).toBeGreaterThanOrEqual(35);
      expect(p.y).toBeLessThanOrEqual(465);
    }
    const radius = fitRadius(cam.center, 5000, size, 16, 10, 17);
    expect(metersToPixels(5000, cam.center.lat, radius.zoom) * 2).toBeCloseTo(328);
  });

  it("cobre a área visível com blocos", () => {
    const tiles = visibleTiles({ ...cam, zoom: 12.3 }, size, 0);
    expect(Math.min(...tiles.map((t) => t.left))).toBeLessThanOrEqual(0);
    expect(Math.max(...tiles.map((t) => t.left + t.size))).toBeGreaterThanOrEqual(size.width);
    expect(Math.max(...tiles.map((t) => t.top + t.size))).toBeGreaterThanOrEqual(size.height);
    expect(tileUrl("https://t/{z}/{x}/{y}.png", { z: 12, x: 1, y: 2 })).toBe("https://t/12/1/2.png");
  });

  it("deixa espaço para os controles à direita", () => {
    const points = [cam.center, { lat: cam.center.lat, lng: cam.center.lng + 0.1 }];
    const fitted = fitPoints(points, size, 32, 10, 14, 40);
    expect(toScreen(points[0], fitted, size).x).toBeCloseTo(32);
    expect(toScreen(points[1], fitted, size).x).toBeCloseTo(288);
  });

  it("limita o arraste e mantém o marcador acima do resumo", () => {
    expect(panBy(cam, 1e6, 0, mapConfig.bounds).center.lng).toBe(mapConfig.bounds.east);
    expect(keepInside({ x: 100, y: 450 }, size, { top: 40, side: 40, bottom: 230 })).toEqual({ x: 0, y: 180 });
  });
});

describe("formulários", () => {
  const photo = { uri: "file://a.jpg", width: 100, height: 100, mimeType: "image/jpeg", fileSize: 1000 };

  it("valida formato, tamanho e quantidade de fotos", () => {
    const r = selectPhotos([photo, { ...photo, mimeType: "image/gif" }, { ...photo, fileSize: 11 * 1024 * 1024 }, photo, photo], 3);
    expect(r.accepted).toHaveLength(2);
    expect(r.problems).toHaveLength(3);
    expect(selectPhotos([{ ...photo, mimeType: "image/heic" }], 0).accepted).toHaveLength(1);
  });

  it("reduz apenas fotos grandes", () => {
    expect(resizeTarget(1800, 900)).toEqual({ width: 900, height: 450 });
    expect(resizeTarget(400, 300)).toBeNull();
  });

  it("monta o calendário", () => {
    expect(shiftMonth({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
    expect(shiftMonth({ year: 2027, month: 0 }, -1)).toEqual({ year: 2026, month: 11 });
    const grid = monthGrid(monthOf("2026-12-30"));
    expect(grid[0].slice(0, 3)).toEqual([null, null, "2026-12-01"]);
    expect(grid.flat().filter(Boolean)).toHaveLength(31);
  });

  it("calcula a data no fuso de Goiânia", () => {
    expect(todayIso(new Date("2027-01-01T02:00:00Z"))).toBe("2026-12-31");
  });

  it("conta filtros ativos", () => {
    expect(extraFilterCount({ ...emptyOpportunityFilters, categoryId: "x", maxDistanceKm: 5, budget: "combinar" })).toBe(2);
    expect(hasProfessionalFilters(professionalPreset({ sort: "servicos" }))).toBe(false);
    expect(hasProfessionalFilters(professionalPreset({ query: "pintor" }))).toBe(true);
  });
});

describe("mercado", () => {
  it("vem da camada de dados", async () => {
    expect(marketLabel(await createMockCatalogRepository().getMarket())).toBe("Goiânia - GO");
  });

  it("adapta moeda e fuso a outro país", () => {
    setRegion({ locale: "en-US", currency: "USD", timeZone: "Asia/Tokyo" });
    try {
      expect(currencySymbol()).toBe("$");
      expect(formatMoney(150000)).toBe("$1,500");
      expect(budgetOptions[0].label).toBe("Até $500");
      expect(todayIso(new Date("2026-12-31T20:00:00Z"))).toBe("2027-01-01");
    } finally {
      setRegion(defaultMarket);
    }
  });
});

describe("código reaproveitado", () => {
  it("embute todas as imagens de demonstração", () => {
    const index = readFileSync(new URL("../src/lib/demo-images.ts", import.meta.url), "utf8");
    for (const file of readdirSync(new URL("../assets/demo", import.meta.url))) {
      expect(index).toContain(`"/demo/${file}": require("../../assets/demo/${file}")`);
    }
  });

  it("usa o nome da marca do site na configuração do app", () => {
    const config = createRequire(import.meta.url)("../app.config.js")({ config: {} });
    expect(config.name).toBeTruthy();
    const shared = new URL("../../src/config/brand.ts", import.meta.url);
    if (existsSync(shared)) expect(readFileSync(shared, "utf8")).toContain(config.name);
  });
});
