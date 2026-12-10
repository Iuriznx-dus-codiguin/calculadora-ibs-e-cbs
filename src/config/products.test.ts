import { describe, expect, it } from "vitest";
import {
  canUseCore,
  canUseModule,
  formatarPreco,
  linkSeguro,
  modulos,
  precoDoModulo,
  products,
} from "./products";

describe("o que cada produto libera", () => {
  it("core e lifetime liberam a calculadora; módulos avulsos não", () => {
    expect(canUseCore(["core"])).toBe(true);
    expect(canUseCore(["lifetime"])).toBe(true);
    expect(canUseCore(["split"])).toBe(false);
  });
  it("core não libera nenhum módulo pago", () => {
    for (const m of modulos) expect(canUseModule(["core", "lifetime"], m.id)).toBe(false);
  });
  it("split e planejamento liberam só o próprio módulo", () => {
    expect(canUseModule(["split"], "split")).toBe(true);
    expect(canUseModule(["split"], "planejamento")).toBe(false);
    expect(canUseModule(["planejamento"], "planejamento")).toBe(true);
    expect(canUseModule(["planejamento"], "split")).toBe(false);
  });
  it("combo_pro libera classificação, checklist e comparador", () => {
    for (const id of ["classificacao", "checklist", "comparador"] as const) {
      expect(canUseModule(["combo_pro"], id)).toBe(true);
      expect(canUseModule(["core"], id)).toBe(false);
    }
    expect(canUseModule(["combo_pro"], "split")).toBe(false);
  });
});

/** O Intl usa espaço não separável entre "R$" e o valor. */
const txt = (s: string | null) => s?.replace(/\s/g, " ") ?? null;

describe("preços e links", () => {
  it("preços combinados: kit R$ 47, Split R$ 26, Planejamento R$ 12, Combo PRO R$ 37", () => {
    expect(products.core.preco).toBe(47);
    expect(txt(precoDoModulo("split"))).toBe("R$ 26");
    expect(txt(precoDoModulo("planejamento"))).toBe("R$ 12");
    expect(txt(precoDoModulo("classificacao"))).toBe("Combo PRO, R$ 37");
    expect(txt(precoDoModulo("comparador"))).toBe("Combo PRO, R$ 37");
    expect(txt(precoDoModulo("checklist"))).toBe("Combo PRO, R$ 37");
  });
  it("formata centavos só quando existem", () => {
    expect(txt(formatarPreco(26))).toBe("R$ 26");
    expect(txt(formatarPreco(19.9))).toBe("R$ 19,90");
  });
  it("aceita só links https", () => {
    expect(linkSeguro("https://pay.exemplo.com/x")).toBe("https://pay.exemplo.com/x");
    expect(linkSeguro("javascript:alert(1)")).toBeNull();
    expect(linkSeguro("http://inseguro.com")).toBeNull();
    expect(linkSeguro("")).toBeNull();
  });
  it("todo módulo tem promessa e produto pago", () => {
    for (const m of modulos) {
      expect(m.promessa.length).toBeGreaterThan(20);
      expect(products[m.produto]).toBeDefined();
    }
  });
});
