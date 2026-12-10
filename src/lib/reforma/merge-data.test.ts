import { describe, expect, it } from "vitest";
import { mergeData } from "./merge-data";
import { dadosBase } from "./versao";

describe("mergeData", () => {
  const base = { a: 1, b: { c: 2, d: [1, 2, 3], e: { f: "x" } }, g: [{ n: 1 }] };

  it("sem payload devolve uma cópia igual", () => {
    const out = mergeData(base);
    expect(out).toEqual(base);
    expect(out).not.toBe(base);
    expect(out.b).not.toBe(base.b);
  });
  it("mescla objetos em profundidade e mantém o que não mudou", () => {
    expect(mergeData(base, { b: { c: 9, e: { f: "y" } } })).toEqual({
      a: 1,
      b: { c: 9, d: [1, 2, 3], e: { f: "y" } },
      g: [{ n: 1 }],
    });
  });
  it("substitui listas inteiras", () => {
    expect(mergeData(base, { b: { d: [7] }, g: [{ n: 2 }, { n: 3 }] })).toMatchObject({
      b: { d: [7] },
      g: [{ n: 2 }, { n: 3 }],
    });
  });
  it("não altera a base nem o payload", () => {
    const payload = { b: { c: 5 } };
    const antes = structuredClone(base);
    const out = mergeData(base, payload);
    out.b.d.push(99);
    expect(base).toEqual(antes);
    expect(payload).toEqual({ b: { c: 5 } });
  });
  it("ignora chaves perigosas", () => {
    const payload = JSON.parse('{"__proto__": {"polu": true}, "a": 2}') as { a: number };
    const out = mergeData(base, payload) as Record<string, unknown>;
    expect(out["a"]).toBe(2);
    expect(({} as Record<string, unknown>)["polu"]).toBeUndefined();
  });
  it("funciona com o rfData real sem alterá-lo", () => {
    const congelado = JSON.stringify(dadosBase);
    const out = mergeData(dadosBase, { params: { irpj: 0.2 }, version: "teste" });
    expect(out.params.irpj).toBe(0.2);
    expect(out.params.csll).toBe(dadosBase.params.csll);
    expect(out.version).toBe("teste");
    expect(JSON.stringify(dadosBase)).toBe(congelado);
  });
});
