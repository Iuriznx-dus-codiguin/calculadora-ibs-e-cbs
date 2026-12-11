import { afterEach, describe, expect, it, vi } from "vitest";
import { AJUSTES_PADRAO } from "./ajustes";
import { aplicarBackup, lerBackup, montarBackup, nomeArquivoBackup } from "./backup";
import { criarSimulacao, historicoStore } from "./historico";
import { COMPARADOR_PADRAO, comparadorStore } from "./modulos/comparador";
import { ESTADO_CALCULADORA_INICIAL } from "./simulacao";
import { EVENTO_GRAVADO } from "./storage";
import { acessoStore, ajustesStore, calculadoraStore } from "./stores";

afterEach(() => localStorage.clear());

const AGORA = new Date("2026-12-11T12:00:00.000Z");
const sim = criarSimulacao("calculadora", ESTADO_CALCULADORA_INICIAL, {
  nome: "Base",
  ajustes: AJUSTES_PADRAO,
  versao: "1.1",
  agora: AGORA,
  id: "a",
});
const envelope = (dados: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    app: "reforma-facil",
    formato: 1,
    exportadoEm: AGORA.toISOString(),
    dados,
    ...extra,
  });

describe("exportar", () => {
  it("leva só o que está salvo e nunca o acesso", () => {
    acessoStore.write({ hashes: ["a".repeat(64)] });
    historicoStore.write({ simulacoes: [sim] });
    calculadoraStore.write(ESTADO_CALCULADORA_INICIAL);
    const { conteudo, secoes } = montarBackup("1.1", AGORA);
    expect(secoes).toEqual(["calculadora", "historico"]);
    const json = JSON.parse(conteudo);
    expect(json).toMatchObject({ app: "reforma-facil", formato: 1, versaoParametros: "1.1" });
    expect(Object.keys(json.dados)).toEqual(["calculadora", "historico"]);
    expect(conteudo).not.toContain("a".repeat(64));
  });
  it("nome do arquivo com a data", () => {
    expect(nomeArquivoBackup(AGORA)).toBe("reforma-facil-backup-2026-12-11.json");
  });
});

describe("ler o arquivo", () => {
  it("recusa JSON inválido, outro app e formato mais novo", () => {
    expect(lerBackup("{nada")).toEqual({ ok: false, erro: "O arquivo não é um JSON válido." });
    expect(lerBackup('{"app":"outro","formato":1,"dados":{}}')).toMatchObject({ ok: false });
    expect(lerBackup(envelope({}, { formato: 2 }))).toMatchObject({
      ok: false,
      erro: expect.stringContaining("versão mais nova"),
    });
  });
  it("aceita BOM, resume as partes e ignora acesso, chaves desconhecidas e partes inválidas", () => {
    const texto =
      "﻿" +
      envelope({
        historico: { simulacoes: [sim] },
        comparador: COMPARADOR_PADRAO,
        acesso: { hashes: ["x"] },
        segredo: 1,
        ajustes: "quebrado",
      });
    const lido = lerBackup(texto);
    if (!lido.ok) throw new Error(lido.erro);
    expect(lido.exportadoEm?.toISOString()).toBe(AGORA.toISOString());
    expect(lido.secoes.map((s) => [s.secao, s.resumo])).toEqual([
      ["historico", "1 simulação"],
      ["comparador", "8 itens"],
    ]);
    expect(lido.ignoradas).toEqual([
      { chave: "acesso", motivo: "o acesso não é importado; digite o código de novo" },
      { chave: "segredo", motivo: "parte desconhecida" },
      { chave: "Cenário e parâmetros", motivo: "formato inválido" },
    ]);
  });
});

describe("importar", () => {
  it("grava as partes lidas, avisa as telas e não mexe no acesso", () => {
    acessoStore.write({ hashes: ["b".repeat(64)] });
    ajustesStore.write({ ...AJUSTES_PADRAO, cenario: 2 });
    const lido = lerBackup(
      envelope({ historico: { simulacoes: [sim] }, comparador: COMPARADOR_PADRAO }),
    );
    if (!lido.ok) throw new Error(lido.erro);
    const ouvinte = vi.fn();
    window.addEventListener(EVENTO_GRAVADO, ouvinte);
    const r = aplicarBackup(lido.secoes);
    window.removeEventListener(EVENTO_GRAVADO, ouvinte);
    expect(r).toEqual({ gravadas: ["historico", "comparador"], falhas: [] });
    expect(ouvinte).toHaveBeenCalledTimes(2);
    expect(historicoStore.readOrFallback().simulacoes[0]?.nome).toBe("Base");
    expect(comparadorStore.readOrFallback().itens).toHaveLength(8);
    expect(ajustesStore.readOrFallback().cenario).toBe(2);
    expect(acessoStore.readOrFallback().hashes).toEqual(["b".repeat(64)]);
  });
  it("exportar e importar devolve os mesmos dados", () => {
    historicoStore.write({ simulacoes: [sim] });
    calculadoraStore.write(ESTADO_CALCULADORA_INICIAL);
    const { conteudo } = montarBackup("1.1", AGORA);
    localStorage.clear();
    const lido = lerBackup(conteudo);
    if (!lido.ok) throw new Error(lido.erro);
    aplicarBackup(lido.secoes);
    expect(historicoStore.readOrFallback()).toEqual({ simulacoes: [sim] });
    expect(calculadoraStore.readOrFallback()).toEqual(ESTADO_CALCULADORA_INICIAL);
  });
});
