import type { IsoDate } from "@/domain/types";

export const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
export const WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"];

export interface Month { year: number; month: number } // month: 0–11

export const monthOf = (date: IsoDate): Month => ({ year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)) - 1 });
export const monthIndex = (m: Month) => m.year * 12 + m.month;
export const shiftMonth = (m: Month, delta: number): Month => {
  const i = monthIndex(m) + delta;
  return { year: Math.floor(i / 12), month: i % 12 };
};

/** Semanas do mês, começando no domingo. `null` preenche os espaços vazios. */
export function monthGrid({ year, month }: Month): (IsoDate | null)[][] {
  const offset = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: (IsoDate | null)[] = Array(offset).fill(null);
  for (let d = 1; d <= days; d++) cells.push(new Date(Date.UTC(year, month, d)).toISOString().slice(0, 10));
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}
