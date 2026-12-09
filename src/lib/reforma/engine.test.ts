import { describe, it, expect } from "vitest";
import { createEngine, type RFData, type CalcInput } from "./engine";
import rfData from "./rfData.json";

// Valores de referência conferidos contra as planilhas (Excel recalculado) e contra o motor Python de conferência.
const data = rfData as unknown as RFData;
const e = createEngine(data, { scenarioIndex: 0 });

describe("calc — Lucro Presumido, serviços em geral, R$ 100 mil/mês, compras R$ 5 mil (bens) + R$ 15 mil (serviços)", () => {
  const inp: CalcInput = { regime: "Lucro Presumido", setor: "Serviços em geral", R: 100000, Cb: 5000, Cs: 15000 };
  it("hoje e em 2026 (ano-teste) a carga é a atual", () => {
    expect(e.calc(inp, "HOJE").total).toBeCloseTo(17530.0, 2);
    expect(e.calc(inp, 2026).total).toBeCloseTo(17530.0, 2);
  });
  it("2027, 2031 e 2033", () => {
    expect(e.calc(inp, 2027).total).toBeCloseTo(21481.81, 2);
    expect(e.calc(inp, 2031).total).toBeCloseTo(22272.21, 2);
    expect(e.calc(inp, 2033).total).toBeCloseTo(25638.89, 2);
  });
  it("CBS + IBS somam o líquido", () => {
    const r = e.calc(inp, 2033);
    expect(r.cbs + r.ibs).toBeCloseTo(r.ibscbs, 6);
  });
});

describe("calc — Simples e MEI", () => {
  it("Simples Anexo III dentro do DAS não muda", () => {
    const inp: CalcInput = { regime: "Simples Nacional", setor: "Serviços em geral", R: 50000, Cb: 2000, Cs: 5000, rbt12: 600000, anexo: "III", opcao: "Dentro do DAS" };
    expect(e.calc(inp, "HOJE").total).toBeCloseTo(5280.0, 2);
    expect(e.calc(inp, 2033).total).toBeCloseTo(5280.0, 2);
  });
  it("MEI serviços: DAS fixo por ano", () => {
    const inp: CalcInput = { regime: "MEI", setor: "Serviços em geral", R: 6000, Cb: 0, Cs: 0, tipoMei: "Serviços" };
    expect(e.calc(inp, "HOJE").total).toBeCloseTo(86.05, 2);
    expect(e.calc(inp, 2033).total).toBeCloseTo(84.05, 2);
  });
});

describe("split payment — exemplo padrão da planilha", () => {
  const s = e.split({
    R: 500000, C: 200000, tratamento: "Padrão (sem redução)", ano: 2027, prazoRecHoje: 40, diasCredito: 30, taxaMes: 0.02, crPersonalizado: 0.5,
    mix: [
      { meio: "PIX e transferência", pct: 0.35, prazo: 0, split: true }, { meio: "Cartão de débito", pct: 0.1, prazo: 1, split: true },
      { meio: "Cartão de crédito à vista", pct: 0.25, prazo: 30, split: true }, { meio: "Cartão de crédito parcelado", pct: 0.15, prazo: 75, split: true },
      { meio: "Boleto", pct: 0.1, prazo: 30, split: true }, { meio: "Dinheiro", pct: 0.05, prazo: 0, split: false },
    ],
  });
  it("peso, débito, crédito e retenção", () => {
    expect(s.tax).toBeCloseTo(0.0950226244343891, 9);
    expect(s.deb).toBeCloseTo(47511.3, 1);
    expect(s.cred).toBeCloseTo(19004.52, 2);
    expect(s.retTotal).toBeCloseTo(45135.75, 2);
  });
  it("capital de giro por modelo", () => {
    expect(s.modelos.bruta.capitalGiro).toBeCloseTo(43631.22, 2);
    expect(s.modelos.liquida.capitalGiro).toBeCloseTo(14807.69, 2);
    expect(s.modelos.personalizado.capitalGiro).toBeCloseTo(29219.46, 2);
    expect(s.modelos.semRetencao.capitalGiro).toBe(0);
  });
});

describe("comparador item a item — Lucro Presumido, 2027", () => {
  const it_ = (nome: string, tipo: "Produto" | "Serviço", tratamento: string, preco: number, custo: number, qtd: number, tributoAtual: "ICMS" | "ISS", aliqAtual: number) =>
    ({ nome, tipo, tratamento, preco, custo, qtd, tributoAtual, aliqAtual, ipi: 0 });
  const r = e.compare({ regime: "Lucro Presumido", opcao: "Dentro do DAS", rbt12: 1200000, anexo: "III", ano: 2027 }, [
    it_("Notebook", "Produto", "Padrão (sem redução)", 4200, 3300, 40, "ICMS", 0.18), it_("Arroz", "Produto", "Alíquota zero", 28, 21, 900, "ICMS", 0.12),
    it_("Medicamento", "Produto", "Redução de 60%", 38, 24, 1500, "ICMS", 0.18), it_("Refeição", "Produto", "Redução de 40%", 42, 15, 1800, "ICMS", 0.18),
    it_("Consultoria", "Serviço", "Padrão (sem redução)", 6500, 800, 25, "ISS", 0.05), it_("Laudo", "Serviço", "Redução de 30%", 3500, 400, 30, "ISS", 0.05),
    it_("SaaS", "Serviço", "Padrão (sem redução)", 390, 60, 220, "ISS", 0.03), it_("Aula", "Serviço", "Redução de 60%", 180, 20, 260, "ISS", 0.03),
  ]);
  it("totais mensais", () => {
    expect(r.totalAntes).toBeCloseTo(63612.35, 2);
    expect(r.totalDepois).toBeCloseTo(67413.94, 2);
  });
  it("maiores aumentos: consultoria, SaaS e laudo", () => {
    expect(r.maioresAumentos.map(x => x.nome)).toEqual(["Consultoria", "SaaS", "Laudo"]);
  });
});

describe("planejamento — serviços, folha R$ 22 mil, Fator R", () => {
  const p = e.plan({ setor: "Serviços em geral", R: 100000, Cb: 5000, Cs: 15000, folha: 22000, ipi: 0, margem: 0.1, rbt12: 1200000, fatorR: true, anexo: "III", tipoMei: "Serviços", ano: 2027 });
  it("Anexo V por Fator R de 22% e MEI indisponível", () => {
    expect(p.anexo).toBe("V");
    expect(p.fatorR).toBeCloseTo(0.22, 6);
    expect(p.rows.find(r => r.key === "MEI")?.disponivel).toBe(false);
  });
  it("melhor regime e bloco do Fator R", () => {
    expect(p.melhor?.key).toBe("SD");
    expect(p.melhor?.totalAno).toBeCloseTo(19075, 2);
    expect(p.fatorRBloco.aumentoFolha).toBeCloseTo(6000, 2);
    expect(p.fatorRBloco.economiaDas).toBeCloseTo(6045, 2);
    expect(p.fatorRBloco.saldo).toBeCloseTo(45, 2);
  });
});

describe("classificação", () => {
  it("encontra grupos por palavra popular", () => {
    expect(e.classify("advogado")[0].treatment).toBe("Redução de 30%");
    expect(e.classify("arroz feijão")[0].treatment).toBe("Alíquota zero");
    expect(e.classify("software")[0].treatment).toBe("Padrão (sem redução)");
  });
});

describe("cenário 2 (cálculo do TCU, CBS 11,3%) reproduz os valores da versão anterior (v1.0)", () => {
  const e2 = createEngine(data, { scenarioIndex: 1 });
  it("Lucro Presumido, serviços, 2027", () => {
    const inp: CalcInput = { regime: "Lucro Presumido", setor: "Serviços em geral", R: 100000, Cb: 5000, Cs: 15000 };
    expect(e2.calc(inp, 2027).total).toBeCloseTo(22002.19, 2);
  });
  it("2028 usa a mesma CBS de 2027 (menos 0,1 ponto do IBS-teste)", () => {
    const inp: CalcInput = { regime: "Lucro Presumido", setor: "Serviços em geral", R: 100000, Cb: 5000, Cs: 15000 };
    expect(e2.calc(inp, 2028).total).toBeCloseTo(e2.calc(inp, 2027).total, 6);
  });
});
