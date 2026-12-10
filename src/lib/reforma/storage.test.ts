import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  defineStore,
  listKeys,
  readRaw,
  readSaved,
  storageKey,
  writeRaw,
  writeSaved,
} from "./storage";

const store = defineStore({
  name: "teste",
  schema: z.object({ n: z.number().min(0) }),
  fallback: () => ({ n: 7 }),
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("chaves", () => {
  it("são versionadas e prefixadas com rf:", () => {
    expect(storageKey("acesso")).toBe("rf:v1:acesso");
    expect(store.key).toBe("rf:v1:teste");
  });
  it("recusam escrita fora do prefixo rf:", () => {
    expect(() => writeRaw("outra:chave", 1)).toThrow();
  });
  it("listKeys mostra só as chaves do app", () => {
    localStorage.setItem("outro-site", "1");
    store.write({ n: 1 });
    expect(listKeys()).toEqual(["rf:v1:teste"]);
  });
});

describe("leitura e escrita tipadas", () => {
  it("grava e lê o valor validado", () => {
    expect(store.write({ n: 3 })).toEqual({ ok: true, value: { n: 3 } });
    expect(JSON.parse(localStorage.getItem("rf:v1:teste") ?? "")).toEqual({ n: 3 });
    expect(store.read()).toEqual({ ok: true, value: { n: 3 } });
  });
  it("vazio devolve null e o fallback", () => {
    expect(store.read()).toEqual({ ok: true, value: null });
    expect(store.readOrFallback()).toEqual({ n: 7 });
  });
  it("JSON corrompido não derruba: erro 'corrompido' e fallback", () => {
    localStorage.setItem("rf:v1:teste", "{n:");
    const result = store.read();
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe("corrompido");
    expect(store.readOrFallback()).toEqual({ n: 7 });
  });
  it("JSON fora do esquema: erro 'invalido' e fallback", () => {
    localStorage.setItem("rf:v1:teste", JSON.stringify({ n: -1 }));
    const result = store.read();
    expect(!result.ok && result.error.kind).toBe("invalido");
    expect(store.readOrFallback()).toEqual({ n: 7 });
  });
  it("não grava valor que não passa no esquema", () => {
    const result = store.write({ n: -5 });
    expect(result.ok).toBe(false);
    expect(localStorage.getItem("rf:v1:teste")).toBeNull();
  });
  it("remove a chave", () => {
    store.write({ n: 1 });
    expect(store.remove()).toBe(true);
    expect(localStorage.getItem("rf:v1:teste")).toBeNull();
  });
});

describe("armazenamento bloqueado ou cheio", () => {
  it("getItem bloqueado: 'indisponivel' e fallback, sem exceção", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("bloqueado", "SecurityError");
    });
    const result = store.read();
    expect(!result.ok && result.error.kind).toBe("indisponivel");
    expect(store.readOrFallback()).toEqual({ n: 7 });
  });
  it("localStorage inacessível (window.localStorage lança)", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("negado", "SecurityError");
    });
    expect(readRaw("rf:v1:teste").ok).toBe(false);
    expect(store.write({ n: 1 }).ok).toBe(false);
    expect(store.remove()).toBe(false);
    expect(listKeys()).toEqual([]);
  });
  it("cota excedida: erro 'cota'", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("cheio", "QuotaExceededError");
    });
    const result = store.write({ n: 1 });
    expect(!result.ok && result.error.kind).toBe("cota");
    expect(!result.ok && result.error.message).toMatch(/cheio/);
  });
});

describe("compatibilidade com as funções da base", () => {
  it("writeSaved/readSaved usam rf:<nome>", () => {
    expect(writeSaved("verificacao", { R: 100000 })).toBe(true);
    expect(JSON.parse(localStorage.getItem("rf:verificacao") ?? "{}")).toEqual({ R: 100000 });
    expect(readSaved("verificacao")).toEqual({ R: 100000 });
  });
  it("readSaved devolve null para JSON inválido", () => {
    localStorage.setItem("rf:invalido", "{");
    expect(readSaved("invalido")).toBeNull();
  });
});
