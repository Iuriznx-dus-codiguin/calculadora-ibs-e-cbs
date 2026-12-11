import { describe, expect, it } from "vitest";
import type { RFData } from "@/lib/reforma/engine";
import rfData from "@/lib/reforma/rfData.json";
import { descreverFator, marcosDoAno } from "./marcos";

const data = rfData as unknown as RFData;
const txt = (s: string) => s.replace(/\s/g, " ");

describe("marcosDoAno (dados do rfData)", () => {
  it("2026 é ano de teste", () => {
    expect(marcosDoAno(data, 2026, "HOJE")).toEqual(["Ano de teste do IBS e da CBS"]);
  });

  it("2027 extingue PIS/Cofins e zera o IPI", () => {
    expect(marcosDoAno(data, 2027, 2026)).toEqual(["PIS e Cofins dão lugar à CBS", "IPI zerado"]);
  });

  it("2028 repete as regras de 2027", () => {
    expect(marcosDoAno(data, 2028, 2027)).toEqual(["Mesmas regras do ano anterior"]);
  });

  it("2029 a 2032 reduzem ICMS/ISS e aumentam o IBS", () => {
    expect(marcosDoAno(data, 2029, 2028).map(txt)).toEqual([
      "ICMS e ISS caem para 90%",
      "IBS em 10% da referência",
    ]);
  });

  it("2033 encerra ICMS e ISS e cobra o IBS integral", () => {
    expect(marcosDoAno(data, 2033, 2032)).toEqual([
      "ICMS e ISS deixam de existir",
      "IBS cobrado integralmente",
    ]);
  });

  it("segue um payload de versão que mude os fatores", () => {
    const alterado = { ...data, res: { ...data.res, "2029": 0.95 } };
    expect(txt(marcosDoAno(alterado, 2029, 2028)[0])).toBe("ICMS e ISS caem para 95%");
  });
});

describe("descreverFator", () => {
  it("traduz os fatores do rfData", () => {
    expect(descreverFator(1)).toBe("Cobrado integralmente");
    expect(descreverFator(0)).toBe("Extinto");
    expect(txt(descreverFator(0.7))).toBe("70% das alíquotas de hoje");
  });
});
