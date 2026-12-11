import { describe, expect, it } from "vitest";
import { createEngine, type RFData } from "./engine";
import rfData from "./rfData.json";
import {
  AVANCADO_PADRAO,
  ENTRADA_INICIAL,
  FORNECEDORES_PADRAO,
  anoComparacao,
  camposDoRegime,
  credFatorPonderado,
  entradaSchema,
  estadoCalculadoraSchema,
  mixValido,
  paraCalcInput,
  somaFechada,
  type Entrada,
} from "./simulacao";

const data = rfData as unknown as RFData;
const entrada = (parcial: Partial<Entrada> = {}): Entrada => ({ ...ENTRADA_INICIAL, ...parcial });

describe("entradaSchema", () => {
  it("aceita a entrada inicial sem mudanças", () => {
    expect(entradaSchema.parse(ENTRADA_INICIAL)).toEqual(ENTRADA_INICIAL);
  });

  it("troca só o campo danificado pelo padrão", () => {
    const lido = entradaSchema.parse({
      ...ENTRADA_INICIAL,
      R: -5,
      regime: "Inventado",
      icms: 7,
      Cb: 1234,
    });
    expect(lido.R).toBe(100000);
    expect(lido.regime).toBe("Lucro Presumido");
    expect(lido.icms).toBeNull();
    expect(lido.Cb).toBe(1234);
  });

  it("recupera os ajustes avançados de um objeto incompleto", () => {
    const lido = entradaSchema.parse({ ...ENTRADA_INICIAL, avancado: { mixAtivo: true } });
    expect(lido.avancado.mixAtivo).toBe(true);
    expect(lido.avancado.fornecedores).toEqual(FORNECEDORES_PADRAO);
    expect(lido.avancado.pst).toBe(0.3);
  });

  it("garante uma linha por tipo de fornecedor, na ordem padrão", () => {
    const lido = entradaSchema.parse({
      ...ENTRADA_INICIAL,
      avancado: {
        ...AVANCADO_PADRAO,
        fornecedores: [{ tipo: FORNECEDORES_PADRAO[2].tipo, participacao: 0.4, credito: 0.2 }],
      },
    });
    expect(lido.avancado.fornecedores.map((f) => f.tipo)).toEqual(
      FORNECEDORES_PADRAO.map((f) => f.tipo),
    );
    expect(lido.avancado.fornecedores[2]).toMatchObject({ participacao: 0.4, credito: 0.2 });
  });

  it("estado salvo sem ano volta a 2033", () => {
    expect(estadoCalculadoraSchema.parse({ entrada: ENTRADA_INICIAL }).ano).toBe(2033);
  });
});

describe("somas e médias dos ajustes", () => {
  it("somaFechada tolera arredondamento", () => {
    expect(somaFechada([0.333333, 0.333333, 0.333334])).toBe(true);
    expect(somaFechada([0.5, 0.4])).toBe(false);
  });

  it("mixValido exige tratamentos existentes e soma de 100%", () => {
    expect(mixValido([], data)).toBe(false);
    expect(mixValido([{ tratamento: "Padrão (sem redução)", pct: 1 }], data)).toBe(true);
    expect(mixValido([{ tratamento: "Inexistente", pct: 1 }], data)).toBe(false);
    expect(
      mixValido(
        [
          { tratamento: "Padrão (sem redução)", pct: 0.6 },
          { tratamento: "Alíquota zero", pct: 0.3 },
        ],
        data,
      ),
    ).toBe(false);
  });

  it("credFatorPonderado é a média do crédito ponderada pelas compras", () => {
    expect(credFatorPonderado(FORNECEDORES_PADRAO)).toBe(1);
    const linhas = FORNECEDORES_PADRAO.map((f, i) => ({
      ...f,
      participacao: [0.5, 0.2, 0.3, 0][i],
      credito: [1, 1, 0.2, 0][i],
    }));
    expect(credFatorPonderado(linhas)).toBeCloseTo(0.5 + 0.2 + 0.06, 10);
    expect(credFatorPonderado(linhas.map((l) => ({ ...l, participacao: 0.1 })))).toBeNull();
  });
});

describe("camposDoRegime", () => {
  const servicos = { tipo: "ISS" as const };
  const comercio = { tipo: "ICMS" as const };

  it("Lucro Presumido mostra compras, tributos de hoje do setor e IPI", () => {
    const c = camposDoRegime(entrada(), servicos, data.params);
    expect(c).toMatchObject({ compras: true, iss: true, icms: false, ipi: true, margem: false });
    expect(camposDoRegime(entrada(), comercio, data.params)).toMatchObject({
      icms: true,
      iss: false,
      st: true,
    });
  });

  it("MEI mostra só a atividade do MEI", () => {
    const c = camposDoRegime(entrada({ regime: "MEI" }), comercio, data.params);
    expect(c).toMatchObject({ mei: true, compras: false, icms: false, ipi: false, st: false });
  });

  it("Simples dentro do DAS esconde compras; regime regular e sublimite mostram", () => {
    const simples = entrada({ regime: "Simples Nacional", rbt12: 1_200_000 });
    expect(camposDoRegime(simples, comercio, data.params)).toMatchObject({
      simples: true,
      compras: false,
      icms: false,
    });
    expect(
      camposDoRegime({ ...simples, opcao: "Regime regular (híbrido)" }, comercio, data.params)
        .compras,
    ).toBe(true);
    const acima = camposDoRegime({ ...simples, rbt12: 4_000_000 }, comercio, data.params);
    expect(acima).toMatchObject({ simplesForaDoSublimite: true, compras: true, icms: true });
  });

  it("autônomo tem ISS, mas não ICMS nem IPI", () => {
    const c = camposDoRegime(
      entrada({ regime: "Autônomo (Pessoa Física)" }),
      comercio,
      data.params,
    );
    expect(c).toMatchObject({ iss: true, icms: false, ipi: false, compras: true });
  });

  it("Lucro Real mostra a margem", () => {
    expect(camposDoRegime(entrada({ regime: "Lucro Real" }), servicos, data.params).margem).toBe(
      true,
    );
  });
});

describe("paraCalcInput", () => {
  const engine = createEngine(data);

  it("reproduz o exemplo de referência (Presumido, Serviços em geral)", () => {
    const input = paraCalcInput(ENTRADA_INICIAL, data);
    expect(engine.calc(input, "HOJE").total).toBeCloseTo(17530, 2);
    expect(engine.calc(input, 2033).total).toBeCloseTo(25638.89, 2);
  });

  it("setor que não existe na versão volta ao primeiro setor", () => {
    expect(paraCalcInput(entrada({ setor: "Setor removido" }), data).setor).toBe(
      data.sectors[0].name,
    );
  });

  it("não usa campos opcionais que a tela esconde", () => {
    const pf = paraCalcInput(
      entrada({ regime: "Autônomo (Pessoa Física)", ipi: 0.1, icms: 0.2 }),
      data,
    );
    expect(pf.ipi).toBe(0);
    expect(pf.icms).toBeNull();
    const presumido = paraCalcInput(entrada({ ipi: 0.1, iss: 0.02 }), data);
    expect(presumido.ipi).toBe(0.1);
    expect(presumido.iss).toBe(0.02);
  });

  it("aplica o Módulo A só quando ativo e com soma de 100%", () => {
    const mix = [
      { tratamento: "Padrão (sem redução)", pct: 0.5 },
      { tratamento: "Alíquota zero", pct: 0.5 },
    ];
    const ativo = paraCalcInput(
      entrada({ avancado: { ...AVANCADO_PADRAO, mixAtivo: true, mix } }),
      data,
    );
    expect(ativo.mix).toEqual(mix);
    const incompleto = paraCalcInput(
      entrada({ avancado: { ...AVANCADO_PADRAO, mixAtivo: true, mix: [mix[0]] } }),
      data,
    );
    expect(incompleto.mix).toBeNull();
    const desligado = paraCalcInput(entrada({ avancado: { ...AVANCADO_PADRAO, mix } }), data);
    expect(desligado.mix).toBeNull();
  });

  it("aplica o Módulo B como credFator e ignora soma diferente de 100%", () => {
    const fornecedores = FORNECEDORES_PADRAO.map((f, i) => ({
      ...f,
      participacao: [0.5, 0, 0.5, 0][i],
    }));
    const avancado = { ...AVANCADO_PADRAO, fornecedoresAtivo: true, fornecedores };
    expect(paraCalcInput(entrada({ avancado }), data).credFator).toBeCloseTo(0.5, 10);
    const errado = {
      ...avancado,
      fornecedores: fornecedores.map((f) => ({ ...f, participacao: 0.1 })),
    };
    expect(paraCalcInput(entrada({ avancado: errado }), data).credFator).toBe(1);
    // MEI não recolhe IBS/CBS por fora: o módulo não entra.
    expect(paraCalcInput(entrada({ regime: "MEI", avancado }), data).credFator).toBe(1);
  });

  it("aplica o Módulo C só em setor de ICMS com tributos por fora", () => {
    const avancado = { ...AVANCADO_PADRAO, stAtivo: true, pst: 0.3 };
    expect(paraCalcInput(entrada({ avancado }), data).pst).toBe(0);
    expect(paraCalcInput(entrada({ setor: "Comércio varejista", avancado }), data).pst).toBe(0.3);
  });

  it("respeita o sublimite dos parâmetros ajustados", () => {
    const simples = entrada({ regime: "Simples Nacional", rbt12: 3_000_000, ipi: 0.05 });
    expect(paraCalcInput(simples, data).ipi).toBe(0);
    expect(paraCalcInput(simples, data, { sublimite: 2_000_000 }).ipi).toBe(0.05);
  });
});

describe("anoComparacao", () => {
  it("troca HOJE por 2033 e mantém os demais anos", () => {
    expect(anoComparacao("HOJE")).toBe(2033);
    expect(anoComparacao(2027)).toBe(2027);
  });
});
