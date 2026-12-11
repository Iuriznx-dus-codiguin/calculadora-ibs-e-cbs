import { describe, expect, it } from "vitest";
import { createEngine, type RFData } from "@/lib/reforma/engine";
import rfData from "@/lib/reforma/rfData.json";
import { ENTRADA_INICIAL, paraCalcInput } from "@/lib/reforma/simulacao";
import { colunasComValor, colunasDoGrafico, tributosAtuais } from "./series";

const data = rfData as unknown as RFData;
const engine = createEngine(data);

describe("séries do gráfico e da tabela", () => {
  const linhas = engine.timeline(paraCalcInput(ENTRADA_INICIAL, data));

  it("a soma das séries de cada coluna é o total do motor", () => {
    for (const coluna of colunasDoGrafico(linhas)) {
      const soma = Object.values(coluna.valores).reduce((a, v) => a + v, 0);
      expect(soma).toBeCloseTo(coluna.total, 6);
    }
  });

  it("rótulos curtos para telas estreitas", () => {
    const colunas = colunasDoGrafico(linhas);
    expect(colunas.map((c) => c.rotuloCurto)).toEqual([
      "Hoje",
      "26",
      "27",
      "28",
      "29",
      "30",
      "31",
      "32",
      "33",
    ]);
  });

  it("esconde colunas sempre zeradas (serviço no Presumido não tem ICMS, IPI nem DAS)", () => {
    expect(colunasComValor(linhas).map((c) => c.chave)).toEqual([
      "iss",
      "pc",
      "cbs",
      "ibs",
      "irpjCsll",
    ]);
  });

  it("tributos atuais de hoje no exemplo: ISS + PIS/Cofins", () => {
    expect(tributosAtuais(linhas[0])).toBeCloseTo(5000 + 3650, 6);
  });
});
