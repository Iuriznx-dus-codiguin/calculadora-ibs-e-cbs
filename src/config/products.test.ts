import { describe, expect, it } from "vitest";
import { canUseCore, canUseModule } from "./products";
import { normalizeCode, accessCodes, supportsVersion } from "./access";
import { readSaved, writeSaved } from "@/lib/reforma/storage";

describe("Regras de acesso do kit", () => {
  it("normaliza códigos em maiúsculas e sem espaços", () => {
    expect(normalizeCode(" rf- core- demo ")).toBe("RF-CORE-DEMO");
  });
  it("respeita a versão máxima de códigos comuns", () => {
    const code = { hash: "example", produtos: ["core" as const], versaoMaxima: 1.1 };
    expect(supportsVersion(code, 1.1)).toBe(true);
    expect(supportsVersion(code, 1.2)).toBe(false);
  });
  it("acesso lifetime não expira por versão", () => {
    expect(supportsVersion({ hash: "example", produtos: ["lifetime"], versaoMaxima: 1.1 }, 2)).toBe(
      true,
    );
  });
  it("core libera calculadora e não libera os módulos extras", () => {
    expect(canUseCore(["core"])).toBe(true);
    expect(canUseCore(["split"])).toBe(false);
    expect(canUseModule(["core"], "split")).toBe(false);
    expect(canUseModule(["core"], "planejamento")).toBe(false);
  });
  it("split libera apenas o respectivo módulo", () => {
    expect(canUseModule(["split"], "split")).toBe(true);
    expect(canUseModule(["split"], "planejamento")).toBe(false);
  });
  it("planejamento libera o respectivo módulo", () => {
    expect(canUseModule(["planejamento"], "planejamento")).toBe(true);
    expect(canUseModule(["planejamento"], "split")).toBe(false);
  });
  it("combo_pro libera classificação, checklist e comparador", () => {
    expect(canUseModule(["combo_pro"], "classificacao")).toBe(true);
    expect(canUseModule(["combo_pro"], "checklist")).toBe(true);
    expect(canUseModule(["combo_pro"], "comparador")).toBe(true);
    expect(canUseModule(["core"], "classificacao")).toBe(false);
    expect(canUseModule(["core"], "checklist")).toBe(false);
    expect(canUseModule(["core"], "comparador")).toBe(false);
    expect(canUseModule(["combo_pro"], "split")).toBe(false);
  });
  it("mantém três códigos distintos de demonstração", () => {
    expect(accessCodes).toHaveLength(3);
    expect(new Set(accessCodes.map((code) => code.hash)).size).toBe(3);
  });
});
describe("Persistência local protegida", () => {
  it("salva exclusivamente com prefixo rf:", () => {
    writeSaved("verification", { R: 100000 });
    expect(JSON.parse(localStorage.getItem("rf:verification") ?? "{}")).toEqual({ R: 100000 });
    expect(readSaved("verification")).toEqual({ R: 100000 });
    localStorage.removeItem("rf:verification");
  });
  it("não interrompe a aplicação quando o JSON salvo é inválido", () => {
    localStorage.setItem("rf:invalid", "{");
    expect(readSaved("invalid")).toBeNull();
    localStorage.removeItem("rf:invalid");
  });
});
