import { describe, expect, it } from "vitest";
import { avisosDeElegibilidade } from "./avisos";
import type { RFData } from "./engine";
import rfData from "./rfData.json";

const params = (rfData as unknown as RFData).params;
const txt = (s: string) => s.replace(/\s/g, " ");

describe("avisosDeElegibilidade", () => {
  it("Simples até o sublimite não tem aviso", () => {
    expect(
      avisosDeElegibilidade({ regime: "Simples Nacional", R: 1e5, rbt12: 3_600_000 }, params),
    ).toEqual([]);
  });

  it("Simples acima de R$ 3,6 mi recolhe ICMS e ISS por fora", () => {
    const [aviso] = avisosDeElegibilidade(
      { regime: "Simples Nacional", R: 1e5, rbt12: 3_600_001 },
      params,
    );
    expect(aviso).toMatchObject({ id: "simples-sublimite", campo: "rbt12", nivel: "alerta" });
    expect(txt(aviso.texto)).toContain("R$ 3.600.000");
  });

  it("Simples acima de R$ 4,8 mi fica inelegível (e não repete o aviso do sublimite)", () => {
    const avisos = avisosDeElegibilidade(
      { regime: "Simples Nacional", R: 1e5, rbt12: 4_800_001 },
      params,
    );
    expect(avisos.map((a) => a.id)).toEqual(["simples-limite"]);
    expect(txt(avisos[0].texto)).toContain("R$ 4.800.000");
  });

  it("MEI acima de R$ 81 mil por ano", () => {
    expect(avisosDeElegibilidade({ regime: "MEI", R: 6750, rbt12: 0 }, params)).toEqual([]);
    const [aviso] = avisosDeElegibilidade({ regime: "MEI", R: 6751, rbt12: 0 }, params);
    expect(aviso).toMatchObject({ id: "mei-limite", campo: "R" });
    expect(txt(aviso.texto)).toContain("R$ 81.000");
  });

  it("Lucro Presumido acima de R$ 78 mi por ano", () => {
    expect(
      avisosDeElegibilidade({ regime: "Lucro Presumido", R: 6_500_000, rbt12: 0 }, params),
    ).toEqual([]);
    const [aviso] = avisosDeElegibilidade(
      { regime: "Lucro Presumido", R: 6_500_001, rbt12: 0 },
      params,
    );
    expect(aviso).toMatchObject({ id: "presumido-limite", campo: "R" });
  });

  it("autônomo acima do limite recebe informação, não alerta", () => {
    const [aviso] = avisosDeElegibilidade(
      { regime: "Autônomo (Pessoa Física)", R: 30_000, rbt12: 0 },
      params,
    );
    expect(aviso).toMatchObject({ id: "autonomo-ibs", nivel: "info" });
  });

  it("usa os limites ajustados pelo usuário", () => {
    const ajustados = { ...params, limiteMei: 100_000 };
    expect(avisosDeElegibilidade({ regime: "MEI", R: 8000, rbt12: 0 }, ajustados)).toEqual([]);
  });
});
