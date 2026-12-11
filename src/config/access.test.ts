import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { versaoValida } from "@/lib/reforma/versao";
import { accessCodes, hashCode, normalizeCode } from "./access";

const raiz = path.resolve(__dirname, "../..");

describe("validação do código de acesso", () => {
  it("normaliza em maiúsculas e sem espaços", () => {
    expect(normalizeCode(" rf- core- demo ")).toBe("RF-CORE-DEMO");
    expect(normalizeCode("a\tb\nc")).toBe("ABC");
  });
  it("o hash do navegador é igual ao do script npm run hash", async () => {
    const codigo = "Teste Qualquer 123";
    const saida = spawnSync(process.execPath, ["scripts/hash.mjs", codigo], {
      cwd: raiz,
      encoding: "utf8",
    });
    expect(saida.status).toBe(0);
    expect(saida.stdout.trim()).toBe(await hashCode(codigo));
    expect(saida.stdout).not.toMatch(/TESTE/i);
  });
  it("o script pede um código quando nenhum é informado", () => {
    const saida = spawnSync(process.execPath, ["scripts/hash.mjs"], {
      cwd: raiz,
      encoding: "utf8",
    });
    expect(saida.status).toBe(1);
    expect(saida.stderr).toMatch(/Uso/);
  });
  it("hashes são SHA-256 em hexadecimal, sem repetição, com versão e produtos válidos", () => {
    const produtos = ["core", "lifetime", "split", "planejamento", "combo_pro"];
    for (const code of accessCodes) {
      expect(code.hash).toMatch(/^[0-9a-f]{64}$/);
      expect(versaoValida(code.versaoMaxima)).toBe(true);
      expect(code.produtos.length).toBeGreaterThan(0);
      expect(code.produtos.every((p) => produtos.includes(p))).toBe(true);
    }
    expect(new Set(accessCodes.map((c) => c.hash)).size).toBe(accessCodes.length);
  });
});

describe("código de acesso único", () => {
  it("existe um só código e ele libera todos os produtos", () => {
    expect(accessCodes).toHaveLength(1);
    expect([...(accessCodes[0]?.produtos ?? [])].sort()).toEqual(
      ["combo_pro", "core", "lifetime", "planejamento", "split"],
    );
  });
});
