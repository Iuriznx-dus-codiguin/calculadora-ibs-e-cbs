import { describe, expect, it } from "vitest";
import { versoes } from "@/data/versoes";
import { montarMotor } from "@/hooks/use-engine";
import { AJUSTES_PADRAO } from "@/lib/reforma/ajustes";
import { criarSimulacao, type Simulacao } from "@/lib/reforma/historico";
import { COMPARADOR_PADRAO } from "@/lib/reforma/modulos/comparador";
import { PLANEJAMENTO_PADRAO } from "@/lib/reforma/modulos/planejamento";
import { SPLIT_PADRAO } from "@/lib/reforma/modulos/split";
import { ESTADO_CALCULADORA_INICIAL } from "@/lib/reforma/simulacao";
import { montarRelatorio } from "../historico/relatorio";
import { montarPdf, nomeArquivoPdf, textoPdf } from "./gerar-pdf";

const versao = versoes.at(-1)!;
const opcoes = { nome: "Simulação de teste", ajustes: AJUSTES_PADRAO, versao: versao.versao };
const AGORA = new Date("2026-12-11T12:00:00.000Z");

describe("texto do PDF", () => {
  it("troca espaços do Intl e símbolos fora das fontes padrão", () => {
    expect(textoPdf("R$ 17.530,00")).toBe("R$ 17.530,00");
    expect(textoPdf("1 234 → 2033 − 2027…")).toBe("1 234 -> 2033 - 2027...");
    expect(textoPdf("Cenário — ação “ok” • ✓")).toBe("Cenário — ação “ok” • ");
  });
  it("nome do arquivo sem acentos nem símbolos", () => {
    expect(nomeArquivoPdf({ nome: "Lucro Presumido · Serviços em geral" }, AGORA)).toBe(
      "reforma-facil-lucro-presumido-servicos-em-geral-2026-12-11.pdf",
    );
    expect(nomeArquivoPdf({ nome: "***" }, AGORA)).toBe("reforma-facil-simulacao-2026-12-11.pdf");
  });
});

describe("geração do PDF", () => {
  const motor = montarMotor(versao, AJUSTES_PADRAO);
  const casos: Simulacao[] = [
    criarSimulacao("calculadora", ESTADO_CALCULADORA_INICIAL, opcoes),
    criarSimulacao("split", SPLIT_PADRAO, opcoes),
    criarSimulacao("planejamento", PLANEJAMENTO_PADRAO, opcoes),
    criarSimulacao("comparador", COMPARADOR_PADRAO, opcoes),
  ];
  it.each(casos.map((s) => [s.tipo, s] as const))(
    "gera o PDF de %s com capa e conteúdo",
    async (_, sim) => {
      const doc = await montarPdf(sim, montarRelatorio(sim, motor), versao, AGORA);
      expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(2);
      const bytes = new Uint8Array(doc.output("arraybuffer"));
      expect(new TextDecoder().decode(bytes.subarray(0, 5))).toBe("%PDF-");
    },
  );
});
