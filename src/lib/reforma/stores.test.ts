import { afterEach, describe, expect, it } from "vitest";
import { ajustesSchema } from "./ajustes";
import { entradaSchema } from "./simulacao";
import {
  CHAVES_LEGADAS,
  acessoSchema,
  acessoStore,
  ajustesStore,
  calculadoraStore,
  migrarArmazenamento,
} from "./stores";

const HASH_A = "a".repeat(64);
const HASH_B = "b".repeat(64);

afterEach(() => localStorage.clear());

describe("esquemas tolerantes", () => {
  it("acesso descarta hashes inválidos e repetidos", () => {
    expect(acessoSchema.parse({ hashes: [HASH_A, HASH_A, "x", 3, HASH_B] })).toEqual({
      hashes: [HASH_A, HASH_B],
    });
    expect(acessoSchema.parse({ hashes: "lixo" })).toEqual({ hashes: [] });
  });
  it("entrada da calculadora corrige só o campo danificado", () => {
    const entrada = entradaSchema.parse({ regime: "Lucro Real", R: -10, Cb: "abc", setor: "" });
    expect(entrada.regime).toBe("Lucro Real");
    expect(entrada.R).toBe(100000);
    expect(entrada.Cb).toBe(5000);
    expect(entrada.setor).toBe("Serviços em geral");
  });
  it("ajustes guardam só parâmetros federais conhecidos e válidos", () => {
    const ajustes = ajustesSchema.parse({
      cenario: 1,
      personalizado: { cbs2728: 0.1, cbs2933: 0.09, ibsRef: 0.18 },
      federais: { irpj: 0.2, csll: 7, desconhecido: 1, limiteMei: 90000 },
    });
    expect(ajustes.federais).toEqual({ irpj: 0.2, limiteMei: 90000 });
    expect(ajustesSchema.parse({ cenario: -3, personalizado: "x" })).toEqual({
      cenario: 0,
      personalizado: null,
      federais: {},
    });
  });
});

describe("migração das chaves da base anterior", () => {
  it("rf:access vira rf:v1:acesso e a chave antiga é removida", () => {
    localStorage.setItem(CHAVES_LEGADAS.acesso, JSON.stringify([HASH_A, "lixo"]));
    const relatorio = migrarArmazenamento();
    expect(acessoStore.readOrFallback()).toEqual({ hashes: [HASH_A] });
    expect(localStorage.getItem(CHAVES_LEGADAS.acesso)).toBeNull();
    expect(relatorio.migradas).toContain("rf:v1:acesso");
  });
  it("une com o acesso v1 já existente", () => {
    acessoStore.write({ hashes: [HASH_B] });
    localStorage.setItem(CHAVES_LEGADAS.acesso, JSON.stringify([HASH_A]));
    migrarArmazenamento();
    expect(acessoStore.readOrFallback().hashes.sort()).toEqual([HASH_A, HASH_B]);
  });
  it("rf:calculator vira rf:v1:calculadora + rf:v1:ajustes", () => {
    localStorage.setItem(
      CHAVES_LEGADAS.calculadora,
      JSON.stringify({
        input: {
          regime: "Simples Nacional",
          setor: "Indústria",
          R: 50000,
          Cb: 1,
          Cs: 2,
          rbt12: 600000,
        },
        year: 2029,
        scenario: 3,
        custom: { cbs2728: 0.11, cbs2933: 0.09, ibsRef: 0.18 },
      }),
    );
    migrarArmazenamento();
    const calc = calculadoraStore.readOrFallback();
    expect(calc.ano).toBe(2029);
    expect(calc.entrada).toMatchObject({
      regime: "Simples Nacional",
      setor: "Indústria",
      R: 50000,
    });
    expect(ajustesStore.readOrFallback()).toEqual({
      cenario: 3,
      personalizado: { cbs2728: 0.11, cbs2933: 0.09, ibsRef: 0.18 },
      federais: {},
    });
    expect(localStorage.getItem(CHAVES_LEGADAS.calculadora)).toBeNull();
  });
  it("não sobrescreve dados v1 e pode rodar de novo sem efeito", () => {
    calculadoraStore.write({ entrada: entradaSchema.parse({ R: 1 }), ano: 2027 });
    localStorage.setItem(
      CHAVES_LEGADAS.calculadora,
      JSON.stringify({ input: { R: 999 }, year: 2033 }),
    );
    migrarArmazenamento();
    migrarArmazenamento();
    expect(calculadoraStore.readOrFallback()).toMatchObject({ ano: 2027, entrada: { R: 1 } });
  });
  it("remove chave antiga corrompida sem lançar erro", () => {
    localStorage.setItem(CHAVES_LEGADAS.acesso, "{quebrado");
    expect(() => migrarArmazenamento()).not.toThrow();
    expect(localStorage.getItem(CHAVES_LEGADAS.acesso)).toBeNull();
    expect(acessoStore.readOrFallback()).toEqual({ hashes: [] });
  });
});
