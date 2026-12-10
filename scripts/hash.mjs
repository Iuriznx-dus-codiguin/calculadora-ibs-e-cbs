// Gera o hash SHA-256 de um código de acesso, com a mesma normalização do app
// (maiúsculas e sem espaços). Uso: npm run hash CODIGO
// A saída padrão traz só o hash; as dicas vão para a saída de erro. O código não é gravado.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const code = process.argv.slice(2).join("").toUpperCase().replace(/\s/g, "");

function ultimaVersao() {
  try {
    const texto = readFileSync(new URL("../src/data/versoes.ts", import.meta.url), "utf8");
    const versoes = [...texto.matchAll(/versao:\s*"(\d+\.\d+)"/g)].map((m) => m[1]);
    return versoes.at(-1) ?? "1.1";
  } catch {
    return "1.1";
  }
}

if (!code) {
  console.error("Uso: npm run hash CODIGO");
  process.exitCode = 1;
} else {
  const hash = createHash("sha256").update(code).digest("hex");
  console.log(hash);
  if (code.length < 16) {
    console.error(
      "\nAtenção: código curto. O repositório é público e o hash fica visível; use 16 ou mais caracteres aleatórios.",
    );
  }
  console.error(
    `\nCole em src/config/access.ts e ajuste os produtos:\n  { hash: "${hash}", produtos: ["core"], versaoMaxima: "${ultimaVersao()}" },`,
  );
}
