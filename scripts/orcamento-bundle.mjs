#!/usr/bin/env node
/**
 * Orçamento de bundle: mede, depois do `vite build`, quanto JavaScript o navegador
 * baixa antes de mostrar qualquer tela (a entrada e tudo o que ela importa de forma
 * estática) e falha se passar do limite ou se uma biblioteca pesada vazar para ela.
 *
 * Uso: npm run build && npm run orcamento
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

/** Limite em KB comprimidos (gzip). Folga de ~10% sobre a medição da fase 5. */
const LIMITE_ENTRADA_KB = 180;
/** Nada disto pode carregar junto com a entrada: só sob demanda. */
const PROIBIDOS_NA_ENTRADA = [
  /jspdf/i,
  /html2canvas/i,
  /autotable/i,
  /gerar-pdf/i,
  /^split-/,
  /^planejamento-/,
  /^classificacao-/,
  /^checklist-/,
  /^comparador-/,
];

const ASSETS = ".output/public/assets";
const SERVIDOR = ".output/server";

function falhar(mensagem) {
  console.error(`✗ ${mensagem}`);
  process.exit(1);
}

if (!existsSync(ASSETS)) falhar(`${ASSETS} não existe. Rode "npm run build" antes.`);

const manifesto = readdirSync(SERVIDOR).find((f) => f.startsWith("_tanstack-start-manifest"));
if (!manifesto) falhar("Manifesto do TanStack Start não encontrado em .output/server.");
const textoManifesto = readFileSync(join(SERVIDOR, manifesto), "utf8");
const entrada = /__root__[\s\S]*?scripts:[\s\S]*?src:\s*"\/assets\/([^"]+\.js)"/.exec(
  textoManifesto,
)?.[1];
if (!entrada) falhar("Não achei o script de entrada da rota raiz no manifesto.");

/** Importações estáticas (`import … from "./x.js"`, `export … from`, `import "./x.js"`). */
const IMPORTACAO = /(?:\bimport|\bexport)\s*(?:[\w$*{}\s,]*?\s*from\s*)?["']\.\/([^"']+\.js)["']/g;

const kb = (bytes) => bytes / 1024;
const gzip = (arquivo) => gzipSync(readFileSync(join(ASSETS, arquivo)), { level: 9 }).length;

const visitados = new Set();
const fila = [entrada];
while (fila.length) {
  const atual = fila.shift();
  if (visitados.has(atual)) continue;
  visitados.add(atual);
  const codigo = readFileSync(join(ASSETS, atual), "utf8");
  for (const m of codigo.matchAll(IMPORTACAO)) if (!visitados.has(m[1])) fila.push(m[1]);
}

const pedacos = [...visitados].map((arquivo) => ({ arquivo, gzip: gzip(arquivo) }));
pedacos.sort((a, b) => b.gzip - a.gzip);
const total = pedacos.reduce((soma, p) => soma + p.gzip, 0);
const css = readdirSync(ASSETS)
  .filter((f) => f.endsWith(".css"))
  .reduce((soma, f) => soma + gzip(f), 0);

console.log(`Entrada: ${entrada} (${pedacos.length} arquivos carregados de início)`);
for (const p of pedacos.slice(0, 8))
  console.log(`  ${kb(p.gzip).toFixed(1).padStart(6)} KB  ${p.arquivo}`);
console.log(`JavaScript inicial: ${kb(total).toFixed(1)} KB gzip (limite ${LIMITE_ENTRADA_KB} KB)`);
console.log(`CSS: ${kb(css).toFixed(1)} KB gzip`);

const vazados = pedacos.filter((p) => PROIBIDOS_NA_ENTRADA.some((r) => r.test(p.arquivo)));
if (vazados.length)
  falhar(`Carregado de início sem precisar: ${vazados.map((p) => p.arquivo).join(", ")}`);
if (kb(total) > LIMITE_ENTRADA_KB)
  falhar(
    `JavaScript inicial passou do limite: ${kb(total).toFixed(1)} KB > ${LIMITE_ENTRADA_KB} KB.`,
  );
console.log("✓ Dentro do orçamento.");
