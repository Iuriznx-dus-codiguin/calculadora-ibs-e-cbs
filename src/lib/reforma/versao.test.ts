import { describe, expect, it } from "vitest";
import { VERSAO_BASE, versoes, type VersaoParametros } from "@/data/versoes";
import { indicePersonalizado } from "./ajustes";
import { createEngine } from "./engine";
import { rfDataSchema } from "./rf-data-schema";
import {
  compararVersoes,
  dadosBase,
  dadosDaVersao,
  escolherVersao,
  rotuloVersao,
  versaoMaisRecente,
  versaoValida,
  versoesNaoIncluidas,
} from "./versao";

const lista: VersaoParametros[] = [
  { versao: "1.0", data: "06/12/2026", changelog: ["a"], payload: {} },
  { versao: "1.1", data: "09/12/2026", changelog: ["b"], payload: {} },
  { versao: "1.2", data: "16/12/2026", changelog: ["c"], payload: { params: { irpj: 0.2 } } },
  { versao: "1.3", data: "10/01/2027", changelog: ["d"], payload: { params: { csll: 0.1 } } },
];

describe("comparação de versões", () => {
  it("compara numericamente maior.menor", () => {
    expect(compararVersoes("1.1", "1.0")).toBeGreaterThan(0);
    expect(compararVersoes("1.10", "1.9")).toBeGreaterThan(0);
    expect(compararVersoes("2.0", "1.12")).toBeGreaterThan(0);
    expect(compararVersoes("1.1", "1.1")).toBe(0);
  });
  it("valida o formato", () => {
    expect(versaoValida("1.2")).toBe(true);
    expect(["1", "v1.2", "1.2.3", "01.2", ""].some(versaoValida)).toBe(false);
  });
  it("rótulo no formato da tela", () => {
    expect(rotuloVersao(lista[0])).toBe("v1.0 — 06/12/2026");
  });
});

describe("escolha da versão", () => {
  const core = (versaoMaxima: string) => ({ produtos: ["core"], versaoMaxima });
  it("sem código ativo não há versão", () => {
    expect(escolherVersao([], lista)).toBeNull();
  });
  it("lifetime usa sempre a mais recente", () => {
    expect(escolherVersao([{ produtos: ["lifetime"], versaoMaxima: "1.0" }], lista)?.versao).toBe(
      "1.3",
    );
  });
  it("sem lifetime usa a maior versaoMaxima entre os códigos", () => {
    expect(escolherVersao([core("1.1"), core("1.2"), core("1.0")], lista)?.versao).toBe("1.2");
  });
  it("um código de módulo com versão maior também conta", () => {
    const split = { produtos: ["split"], versaoMaxima: "1.3" };
    expect(escolherVersao([core("1.1"), split], lista)?.versao).toBe("1.3");
  });
  it("limita às versões publicadas", () => {
    expect(escolherVersao([core("9.9")], lista)?.versao).toBe("1.3");
  });
  it("versaoMaxima anterior a todas cai na mais antiga", () => {
    expect(escolherVersao([core("0.5")], lista)?.versao).toBe("1.0");
  });
  it("versões não incluídas no código", () => {
    expect(versoesNaoIncluidas(lista[1], lista).map((v) => v.versao)).toEqual(["1.2", "1.3"]);
    expect(versoesNaoIncluidas(lista[3], lista)).toEqual([]);
  });
});

describe("dados de cada versão", () => {
  it("até a versão base usa o rfData.json sem mudanças", () => {
    expect(dadosDaVersao("1.0", lista, dadosBase, "1.1")).toEqual(dadosBase);
    expect(dadosDaVersao("1.1", lista, dadosBase, "1.1")).toEqual(dadosBase);
  });
  it("aplica os payloads posteriores à base em ordem, até a versão pedida", () => {
    const v12 = dadosDaVersao("1.2", lista, dadosBase, "1.1");
    expect(v12.params.irpj).toBe(0.2);
    expect(v12.params.csll).toBe(dadosBase.params.csll);
    const v13 = dadosDaVersao("1.3", lista, dadosBase, "1.1");
    expect(v13.params).toMatchObject({ irpj: 0.2, csll: 0.1 });
  });
});

describe("versões publicadas (src/data/versoes.ts)", () => {
  it("começa pela v1.0 de 06/12/2026 e inclui a v1.1 de 09/12/2026", () => {
    expect(rotuloVersao(versoes[0])).toBe("v1.0 — 06/12/2026");
    expect(versoes.map(rotuloVersao)).toContain("v1.1 — 09/12/2026");
  });
  it("estão em ordem crescente, sem repetição, com formato e data válidos", () => {
    for (const [i, v] of versoes.entries()) {
      expect(versaoValida(v.versao)).toBe(true);
      expect(v.data).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
      expect(v.changelog.length).toBeGreaterThan(0);
      if (i > 0) expect(compararVersoes(v.versao, versoes[i - 1].versao)).toBeGreaterThan(0);
    }
  });
  it("a versão base é a que o rfData.json declara", () => {
    expect(dadosBase.version.startsWith(`v${VERSAO_BASE} `)).toBe(true);
    expect(versoes.some((v) => v.versao === VERSAO_BASE)).toBe(true);
  });
  it.each(versoes.map((v) => [v.versao]))("v%s gera dados completos e calculáveis", (versao) => {
    const dados = dadosDaVersao(versao);
    const validacao = rfDataSchema.safeParse(dados);
    expect(validacao.error?.issues ?? []).toEqual([]);
    const total = createEngine(dados).calc(
      { regime: "Lucro Presumido", setor: dados.sectors[0].name, R: 100000, Cb: 0, Cs: 0 },
      2033,
    ).total;
    expect(Number.isFinite(total)).toBe(true);
  });
  it.each(versoes.map((v) => [v.versao]))(
    "v%s mantém os cenários nas mesmas posições (a escolha do usuário é salva pelo índice)",
    (versao) => {
      const dados = dadosDaVersao(versao);
      expect(dados.scenarios).toHaveLength(dadosBase.scenarios.length);
      const personalizado = indicePersonalizado(dados);
      expect(personalizado).toBe(indicePersonalizado(dadosBase));
      expect(dados.scenarios[personalizado].name.startsWith("Personalizado")).toBe(true);
    },
  );
  it("a mais recente é a última da lista", () => {
    expect(versaoMaisRecente()).toBe(versoes.at(-1));
  });
});
