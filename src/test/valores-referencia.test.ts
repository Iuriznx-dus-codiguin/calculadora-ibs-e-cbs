/**
 * Valores de referência do kit (planilha), calculados pelo mesmo caminho da interface:
 * montarMotor (versão + ajustes) → conversões das telas → motor. O cenário TCU é o da planilha;
 * o padrão do app (Senado) dá outros números e está coberto em engine.test.ts.
 */
import { describe, expect, it } from "vitest";
import { versoes } from "@/data/versoes";
import { montarMotor } from "@/hooks/use-engine";
import { AJUSTES_PADRAO } from "@/lib/reforma/ajustes";
import { COMPARADOR_PADRAO, paraItensDoMotor } from "@/lib/reforma/modulos/comparador";
import { SPLIT_PADRAO, paraSplitInput } from "@/lib/reforma/modulos/split";
import { ENTRADA_INICIAL, paraCalcInput } from "@/lib/reforma/simulacao";
import { dadosDaVersao } from "@/lib/reforma/versao";

/** Versão de parâmetros da planilha do kit. Fixa: versões novas não mudam estes valores. */
const VERSAO_PLANILHA = "1.1";
const versao = versoes.find((v) => v.versao === VERSAO_PLANILHA)!;
const cenarioTcu = dadosDaVersao(versao.versao).scenarios.findIndex((s) => s.name.includes("TCU"));
const { engine, data } = montarMotor(versao, { ...AJUSTES_PADRAO, cenario: cenarioTcu });

describe("valores de referência da planilha (cenário TCU)", () => {
  it("a versão da planilha e o cenário TCU existem nos dados", () => {
    expect(versao).toBeDefined();
    expect(cenarioTcu).toBeGreaterThanOrEqual(0);
  });

  it("Calculadora: R$ 17.530 hoje e R$ 25.639 em 2033", () => {
    const input = paraCalcInput(ENTRADA_INICIAL, data, engine.params);
    expect(engine.calc(input, "HOJE").total).toBeCloseTo(17530, 0);
    expect(Math.round(engine.calc(input, 2033).total)).toBe(25639);
  });

  it("Split payment: ≈ R$ 46.618 (bruta) e R$ 15.821 (líquida) de capital de giro", () => {
    const r = engine.split(paraSplitInput(SPLIT_PADRAO, data));
    expect(Math.round(r.modelos.bruta.capitalGiro)).toBe(46618);
    expect(Math.round(r.modelos.liquida.capitalGiro)).toBe(15821);
  });

  it("Comparador: R$ 63.612 antes e R$ 69.535 depois", () => {
    const r = engine.compare(
      COMPARADOR_PADRAO.config,
      paraItensDoMotor(COMPARADOR_PADRAO.itens, data),
    );
    expect(Math.round(r.totalAntes)).toBe(63612);
    expect(Math.round(r.totalDepois)).toBe(69535);
  });
});
