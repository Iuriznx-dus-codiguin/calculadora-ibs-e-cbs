import { describe, expect, it } from "vitest";
import {
  avisoEducativo,
  brl,
  lerNumero,
  numeroCompacto,
  percent,
  pontosPercentuais,
} from "./format";

const txt = (s: string) => s.replace(/\s/g, " ");

describe("lerNumero", () => {
  it.each([
    ["1.234,56", 1234.56],
    ["100.000", 100000],
    ["100.000,00", 100000],
    ["12,5", 12.5],
    ["12.5", 12.5],
    ["R$ 5.000,00", 5000],
    ["18%", 18],
    ["0", 0],
    [" 7 ", 7],
  ])("%s → %d", (texto, esperado) => {
    expect(lerNumero(texto)).toBe(esperado);
  });

  it.each(["", "abc", "1,2,3", "--1"])("%s não é número", (texto) => {
    expect(lerNumero(texto)).toBeNull();
  });
});

describe("formatação pt-BR", () => {
  it("não mostra -R$ 0,00 para resíduos", () => {
    expect(txt(brl(-0.001))).toBe("R$ 0,00");
    expect(txt(brl(17530))).toBe("R$ 17.530,00");
  });

  it("percentual e pontos percentuais", () => {
    expect(txt(percent(0.2564))).toBe("25,6%");
    expect(pontosPercentuais(0.0811)).toBe("+8,1 p.p.");
    expect(pontosPercentuais(-0.02)).toBe("-2,0 p.p.");
    expect(pontosPercentuais(0.0001)).toBe("0,0 p.p.");
  });

  it("número compacto para eixos", () => {
    expect(txt(numeroCompacto(20000))).toBe("20 mil");
    expect(txt(numeroCompacto(0))).toBe("0");
  });

  it("rodapé educativo com a data da versão", () => {
    expect(avisoEducativo("09/12/2026")).toBe(
      "Estimativa educativa baseada na legislação e nas decisões até 09/12/2026 e nos parâmetros da versão vigente. Não substitui a orientação de um contador.",
    );
  });
});
