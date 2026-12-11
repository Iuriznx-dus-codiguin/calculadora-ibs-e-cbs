import { describe, expect, it } from "vitest";
import { versoes } from "@/data/versoes";
import { montarMotor } from "@/hooks/use-engine";
import { AJUSTES_PADRAO } from "@/lib/reforma/ajustes";
import { criarSimulacao } from "@/lib/reforma/historico";
import { COMPARADOR_PADRAO, ITENS_EXEMPLO } from "@/lib/reforma/modulos/comparador";
import { PLANEJAMENTO_PADRAO } from "@/lib/reforma/modulos/planejamento";
import { SPLIT_PADRAO } from "@/lib/reforma/modulos/split";
import { ESTADO_CALCULADORA_INICIAL, paraCalcInput } from "@/lib/reforma/simulacao";
import { diferencaItens, linhasLadoALado, montarRelatorio, type ItemRelatorio } from "./relatorio";

const versao = versoes.at(-1)!;
const motor = montarMotor(versao, AJUSTES_PADRAO);
const opcoes = { nome: "Teste", ajustes: AJUSTES_PADRAO, versao: versao.versao };
const valor = (itens: ItemRelatorio[], chave: string) =>
  itens.find((i) => i.chave === chave)?.valor;

describe("relatório da Calculadora", () => {
  const sim = criarSimulacao("calculadora", ESTADO_CALCULADORA_INICIAL, opcoes);
  const rel = montarRelatorio(sim, motor);

  it("usa exatamente os números do motor", () => {
    const input = paraCalcInput(
      ESTADO_CALCULADORA_INICIAL.entrada,
      motor.data,
      motor.engine.params,
    );
    const hoje = motor.engine.calc(input, "HOJE");
    const ano = motor.engine.calc(input, 2033);
    expect(valor(rel.indicadores, "hoje")).toBe(hoje.total);
    expect(valor(rel.indicadores, "noAno")).toBe(ano.total);
    expect(valor(rel.indicadores, "diferenca")).toBe(ano.total - hoje.total);
    expect(hoje.total).toBeCloseTo(17530, 2);
  });
  it("tabela anual de hoje a 2033, com o ano escolhido em destaque", () => {
    const [tabela] = rel.tabelas;
    expect(tabela?.linhas.map((l) => l[0])).toEqual([
      "Hoje",
      "2026",
      "2027",
      "2028",
      "2029",
      "2030",
      "2031",
      "2032",
      "2033",
    ]);
    expect(tabela?.destaque).toBe(8);
    expect(rel.grafico?.tipo).toBe("empilhado");
  });
  it("mostra só os campos que valem para o regime", () => {
    const chaves = rel.entradas.map((i) => i.chave);
    expect(chaves).toContain("iss");
    expect(chaves).not.toContain("rbt12");
    expect(chaves).not.toContain("tipoMei");
  });
});

describe("relatório do Split payment", () => {
  it("modelos de retenção vêm do motor", () => {
    const rel = montarRelatorio(criarSimulacao("split", SPLIT_PADRAO, opcoes), motor);
    const r = motor.engine.split({ ...SPLIT_PADRAO });
    expect(valor(rel.indicadores, "capitalBruta")).toBe(r.modelos.bruta.capitalGiro);
    expect(rel.tabelas.map((t) => t.titulo)).toEqual([
      "Modelos de retenção",
      "Meios de pagamento (retenção bruta)",
    ]);
  });
  it("mix que não soma 100% não mostra resultado", () => {
    const mix = SPLIT_PADRAO.mix.map((l, i) => (i === 0 ? { ...l, pct: 0.3 } : l));
    const rel = montarRelatorio(criarSimulacao("split", { ...SPLIT_PADRAO, mix }, opcoes), motor);
    expect(rel.indicadores).toEqual([]);
    expect(rel.grafico).toBeNull();
    expect(rel.notas[0]).toContain("não 100%");
  });
});

describe("relatório do Planejamento", () => {
  it("indica o regime de menor carga e explica os indisponíveis", () => {
    const rel = montarRelatorio(criarSimulacao("planejamento", PLANEJAMENTO_PADRAO, opcoes), motor);
    expect(valor(rel.indicadores, "melhor")).toBe("Simples Nacional (DAS)");
    const mei = rel.tabelas[0]?.linhas.find((l) => l[0] === "MEI");
    expect(mei?.[1]).toEqual({ texto: expect.stringContaining("limite anual do MEI"), colunas: 4 });
  });
});

describe("relatório do Comparador", () => {
  it("totais iguais aos do motor e gráfico limitado a 15 itens", () => {
    const rel = montarRelatorio(criarSimulacao("comparador", COMPARADOR_PADRAO, opcoes), motor);
    expect(valor(rel.indicadores, "antes")).toBeCloseTo(63612.35, 2);
    const muitos = Array.from({ length: 20 }, (_, i) => ({
      ...ITENS_EXEMPLO[0]!,
      id: `i${i}`,
      nome: `Item ${i}`,
    }));
    const grande = montarRelatorio(
      criarSimulacao("comparador", { ...COMPARADOR_PADRAO, itens: muitos }, opcoes),
      motor,
    );
    expect(grande.grafico?.tipo === "barras" && grande.grafico.barras.length).toBe(15);
  });
});

describe("comparar duas", () => {
  const a: ItemRelatorio[] = [
    { chave: "R", rotulo: "Faturamento", valor: 100000, formato: "brl" },
    {
      chave: "noAno",
      rotulo: "Imposto em 2033",
      rotuloComparacao: "Imposto no ano",
      valor: 10,
      formato: "brl",
    },
    { chave: "so-a", rotulo: "Só na primeira", valor: "x", formato: "texto" },
  ];
  const b: ItemRelatorio[] = [
    { chave: "R", rotulo: "Faturamento", valor: 150000, formato: "brl" },
    {
      chave: "noAno",
      rotulo: "Imposto em 2030",
      rotuloComparacao: "Imposto no ano",
      valor: 20,
      formato: "brl",
    },
    { chave: "so-b", rotulo: "Só na segunda", valor: 0.1, formato: "pct" },
  ];
  it("une as chaves e calcula a diferença de exibição", () => {
    const linhas = linhasLadoALado(a, b);
    expect(linhas.map((l) => l.chave)).toEqual(["R", "noAno", "so-a", "so-b"]);
    expect(linhas[0]?.diferenca).toMatch(/^\+R\$\s50\.000,00$/);
    expect(linhas[1]?.rotulo).toBe("Imposto no ano");
    expect(linhas[2]?.b).toBe("—");
    expect(linhas[3]?.a).toBe("—");
  });
  it("diferença de percentuais em pontos percentuais; texto não tem diferença", () => {
    const pct = (v: number): ItemRelatorio => ({
      chave: "c",
      rotulo: "Carga",
      valor: v,
      formato: "pct",
    });
    expect(diferencaItens(pct(0.175), pct(0.256))).toBe("+8,1 p.p.");
    expect(diferencaItens(a[2]!, a[2]!)).toBeNull();
  });
});
