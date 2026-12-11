import { afterEach, describe, expect, it, vi } from "vitest";
import type { VersaoParametros } from "@/data/versoes";
import { AJUSTES_PADRAO } from "./ajustes";
import {
  MAX_NOME_SIMULACAO,
  MAX_SIMULACOES,
  abrirNaFerramenta,
  adicionar,
  alterarHistorico,
  criarSimulacao,
  duplicar,
  excluir,
  historicoSchema,
  historicoStore,
  nomeSugerido,
  podemSerComparadas,
  renomear,
  versaoDoRecalculo,
  type Historico,
} from "./historico";
import { COMPARADOR_PADRAO } from "./modulos/comparador";
import { PLANEJAMENTO_PADRAO } from "./modulos/planejamento";
import { SPLIT_PADRAO, splitStore } from "./modulos/split";
import { ESTADO_CALCULADORA_INICIAL } from "./simulacao";
import { EVENTO_GRAVADO } from "./storage";
import { ajustesStore, calculadoraStore } from "./stores";

afterEach(() => localStorage.clear());

const AGORA = new Date("2026-12-11T12:00:00.000Z");
const opcoes = (nome: string, id?: string) => ({
  nome,
  ajustes: AJUSTES_PADRAO,
  versao: "1.1",
  agora: AGORA,
  ...(id ? { id } : {}),
});
const calc = (nome: string, id?: string) =>
  criarSimulacao("calculadora", ESTADO_CALCULADORA_INICIAL, opcoes(nome, id));
const cheio = (): Historico => ({
  simulacoes: Array.from({ length: MAX_SIMULACOES }, (_, i) => calc(`S${i}`, `id-${i}`)),
});

describe("criar simulação", () => {
  it("valida, copia os dados e guarda versão, ajustes e data", () => {
    const sim = calc("  Minha simulação  ");
    expect(sim.nome).toBe("Minha simulação");
    expect(sim.versao).toBe("1.1");
    expect(sim.criadaEm).toBe(AGORA.toISOString());
    expect(sim.dados).toEqual(ESTADO_CALCULADORA_INICIAL);
    expect(sim.dados).not.toBe(ESTADO_CALCULADORA_INICIAL);
  });
  it("nome vazio vira o nome do tipo; nome longo é cortado", () => {
    expect(criarSimulacao("split", SPLIT_PADRAO, opcoes("   ")).nome).toBe("Split payment");
    expect(calc("x".repeat(200)).nome).toHaveLength(MAX_NOME_SIMULACAO);
  });
});

describe("operações do histórico", () => {
  it("adicionar põe no topo e recusa com 50", () => {
    const h = adicionar(adicionar({ simulacoes: [] }, calc("A", "a"))!, calc("B", "b"))!;
    expect(h.simulacoes.map((s) => s.nome)).toEqual(["B", "A"]);
    expect(adicionar(cheio(), calc("Nova"))).toBeNull();
  });
  it("duplicar cria cópia logo acima da original, com outro id", () => {
    const base: Historico = { simulacoes: [calc("A", "a"), calc("B", "b")] };
    const h = duplicar(base, "b", new Date("2026-12-12T00:00:00.000Z"))!;
    expect(h.simulacoes.map((s) => s.nome)).toEqual(["A", "Cópia de B", "B"]);
    expect(h.simulacoes[1]?.id).not.toBe("b");
    expect(h.simulacoes[1]?.criadaEm).toBe("2026-12-12T00:00:00.000Z");
    expect(duplicar(base, "inexistente")).toBeNull();
    expect(duplicar(cheio(), "id-0")).toBeNull();
  });
  it("renomear recusa nome vazio", () => {
    const base: Historico = { simulacoes: [calc("A", "a")] };
    expect(renomear(base, "a", "   ")).toBeNull();
    expect(renomear(base, "a", "  Novo  ")?.simulacoes[0]?.nome).toBe("Novo");
  });
  it("excluir remove só a escolhida", () => {
    const base: Historico = { simulacoes: [calc("A", "a"), calc("B", "b")] };
    expect(excluir(base, "a").simulacoes.map((s) => s.id)).toEqual(["b"]);
  });
  it("só compara simulações diferentes do mesmo tipo", () => {
    const a = calc("A", "a");
    const split = criarSimulacao("split", SPLIT_PADRAO, opcoes("S", "s"));
    expect(podemSerComparadas(a, calc("B", "b"))).toBe(true);
    expect(podemSerComparadas(a, a)).toBe(false);
    expect(podemSerComparadas(a, split)).toBe(false);
  });
});

describe("leitura tolerante", () => {
  it("descarta itens danificados e ids repetidos sem perder os outros", () => {
    const bom = calc("Boa", "a");
    const lido = historicoSchema.parse({
      simulacoes: [
        bom,
        { ...bom },
        { tipo: "calculadora", nome: "" },
        42,
        { ...bom, id: "b", tipo: "x" },
      ],
    });
    expect(lido.simulacoes.map((s) => s.id)).toEqual(["a"]);
    expect(historicoSchema.parse({ simulacoes: "lixo" }).simulacoes).toEqual([]);
  });
  it("corta em 50", () => {
    const muitas = Array.from({ length: 60 }, (_, i) => calc(`S${i}`, `id-${i}`));
    expect(historicoSchema.parse({ simulacoes: muitas }).simulacoes).toHaveLength(MAX_SIMULACOES);
  });
});

describe("versão do recálculo", () => {
  const v = (versao: string): VersaoParametros => ({
    versao,
    data: "01/01/2027",
    changelog: [],
    payload: {},
  });
  const lista = [v("1.0"), v("1.1"), v("1.2")];
  it("usa a versão salva quando ela está no acesso", () => {
    expect(versaoDoRecalculo("1.0", lista[2]!, lista).versao).toBe("1.0");
  });
  it("não libera versão mais nova que a do acesso nem versão desconhecida", () => {
    expect(versaoDoRecalculo("1.2", lista[1]!, lista).versao).toBe("1.1");
    expect(versaoDoRecalculo("9.9", lista[1]!, lista).versao).toBe("1.1");
  });
});

describe("nome sugerido", () => {
  it("descreve cada tipo", () => {
    expect(nomeSugerido({ tipo: "calculadora", dados: ESTADO_CALCULADORA_INICIAL })).toBe(
      "Lucro Presumido · Serviços em geral",
    );
    expect(nomeSugerido({ tipo: "split", dados: SPLIT_PADRAO })).toMatch(
      /^Split payment · R\$\s500 mil por mês · 2027$/,
    );
    expect(nomeSugerido({ tipo: "planejamento", dados: PLANEJAMENTO_PADRAO })).toBe(
      "Planejamento · Serviços em geral · 2027",
    );
    expect(nomeSugerido({ tipo: "comparador", dados: COMPARADOR_PADRAO })).toBe(
      "Comparador · 8 itens · 2027",
    );
  });
});

describe("gravação no navegador", () => {
  it("alterarHistorico grava e avisa as telas abertas", () => {
    const ouvinte = vi.fn();
    window.addEventListener(EVENTO_GRAVADO, ouvinte);
    const r = alterarHistorico((h) => adicionar(h, calc("A", "a")));
    window.removeEventListener(EVENTO_GRAVADO, ouvinte);
    expect(r.ok).toBe(true);
    expect(historicoStore.readOrFallback().simulacoes).toHaveLength(1);
    expect((ouvinte.mock.calls[0]?.[0] as CustomEvent<string>).detail).toBe(historicoStore.key);
  });
  it("histórico cheio devolve a mensagem e não grava", () => {
    historicoStore.write(cheio());
    const r = alterarHistorico((h) => adicionar(h, calc("Nova")));
    expect(r).toEqual({ ok: false, mensagem: expect.stringContaining("50 simulações") });
  });
  it("histórico danificado não é sobrescrito", () => {
    localStorage.setItem(historicoStore.key, "{quebrado");
    const r = alterarHistorico((h) => adicionar(h, calc("A")));
    expect(r.ok).toBe(false);
    expect(localStorage.getItem(historicoStore.key)).toBe("{quebrado");
  });
  it("abrir na ferramenta grava as entradas e os ajustes da simulação", () => {
    const ajustes = { ...AJUSTES_PADRAO, cenario: 1 };
    const sim = criarSimulacao(
      "split",
      { ...SPLIT_PADRAO, R: 123456 },
      { ...opcoes("S"), ajustes },
    );
    expect(abrirNaFerramenta(sim)).toEqual({ ok: true });
    expect(splitStore.readOrFallback().R).toBe(123456);
    expect(ajustesStore.readOrFallback().cenario).toBe(1);
    expect(calculadoraStore.read()).toEqual({ ok: true, value: null });
  });
});
