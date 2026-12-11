/**
 * Todas as chaves que o app grava no navegador, num só lugar (útil para backup e privacidade).
 * Formato: "rf:v1:<nome>". As chaves sem versão da base anterior são migradas uma única vez.
 */
import { z } from "zod";
import { AJUSTES_PADRAO, ajustesSchema, personalizadoSchema } from "./ajustes";
import {
  ESTADO_CALCULADORA_INICIAL,
  anoSchema,
  entradaSchema,
  estadoCalculadoraSchema,
} from "./simulacao";
import { STORAGE_PREFIX, defineStore, readRaw, removeRaw } from "./storage";

const hashSchema = z.string().regex(/^[0-9a-f]{64}$/);

export const acessoSchema = z.object({
  /** Hashes SHA-256 dos códigos ativados. O código em texto nunca é gravado. */
  hashes: z
    .array(z.unknown())
    .catch([])
    .transform((items) =>
      [...new Set(items.filter((h): h is string => hashSchema.safeParse(h).success))].slice(0, 50),
    ),
});
export type Acesso = z.infer<typeof acessoSchema>;

export const acessoStore = defineStore({
  name: "acesso",
  schema: acessoSchema,
  fallback: (): Acesso => ({ hashes: [] }),
});

export const calculadoraStore = defineStore({
  name: "calculadora",
  schema: estadoCalculadoraSchema,
  fallback: () => structuredClone(ESTADO_CALCULADORA_INICIAL),
});

export const ajustesStore = defineStore({
  name: "ajustes",
  schema: ajustesSchema,
  fallback: () => structuredClone(AJUSTES_PADRAO),
});

/* ------------------------------------------------------------------ migração */

export const CHAVES_LEGADAS = { acesso: "rf:access", calculadora: "rf:calculator" } as const;

const legadoCalculadoraSchema = z.object({
  input: z.unknown(),
  year: z.unknown().optional(),
  scenario: z.unknown().optional(),
  custom: z.unknown().optional(),
});

export interface RelatorioMigracao {
  migradas: string[];
  removidas: string[];
}

/**
 * Copia as chaves da base anterior ("rf:access" e "rf:calculator") para o formato v1, sem
 * sobrescrever dados v1 que já existam, e remove as antigas. Pode ser chamada várias vezes.
 */
export function migrarArmazenamento(): RelatorioMigracao {
  const relatorio: RelatorioMigracao = { migradas: [], removidas: [] };

  const acessoAntigo = readRaw(CHAVES_LEGADAS.acesso);
  if (acessoAntigo.ok && acessoAntigo.value !== null) {
    const atual = acessoStore.read();
    const hashes = Array.isArray(acessoAntigo.value) ? acessoAntigo.value : [];
    const existentes = atual.ok && atual.value ? atual.value.hashes : [];
    const escrito = acessoStore.write(acessoSchema.parse({ hashes: [...existentes, ...hashes] }));
    if (escrito.ok) {
      relatorio.migradas.push(acessoStore.key);
      if (removeRaw(CHAVES_LEGADAS.acesso)) relatorio.removidas.push(CHAVES_LEGADAS.acesso);
    }
  } else if (!acessoAntigo.ok && acessoAntigo.error.kind === "corrompido") {
    if (removeRaw(CHAVES_LEGADAS.acesso)) relatorio.removidas.push(CHAVES_LEGADAS.acesso);
  }

  const calcAntiga = readRaw(CHAVES_LEGADAS.calculadora);
  if (calcAntiga.ok && calcAntiga.value !== null) {
    const legado = legadoCalculadoraSchema.safeParse(calcAntiga.value);
    let ok = true;
    if (legado.success) {
      const jaTemCalc = calculadoraStore.read();
      if (jaTemCalc.ok && jaTemCalc.value === null) {
        const estado = {
          entrada: entradaSchema.parse(
            typeof legado.data.input === "object" && legado.data.input ? legado.data.input : {},
          ),
          ano: anoSchema.catch(2033).parse(legado.data.year),
        };
        ok = calculadoraStore.write(estado).ok && ok;
        if (ok) relatorio.migradas.push(calculadoraStore.key);
      }
      const jaTemAjustes = ajustesStore.read();
      if (jaTemAjustes.ok && jaTemAjustes.value === null) {
        const ajustes = ajustesSchema.parse({
          cenario: legado.data.scenario,
          personalizado: personalizadoSchema.safeParse(legado.data.custom).data ?? null,
          federais: {},
        });
        ok = ajustesStore.write(ajustes).ok && ok;
        if (ok) relatorio.migradas.push(ajustesStore.key);
      }
    }
    if (ok && removeRaw(CHAVES_LEGADAS.calculadora))
      relatorio.removidas.push(CHAVES_LEGADAS.calculadora);
  } else if (!calcAntiga.ok && calcAntiga.error.kind === "corrompido") {
    if (removeRaw(CHAVES_LEGADAS.calculadora)) relatorio.removidas.push(CHAVES_LEGADAS.calculadora);
  }

  return relatorio;
}

let migrado = false;
/** Executa a migração uma vez por carregamento de página (no navegador). */
export function garantirMigracao(): void {
  if (migrado || typeof window === "undefined") return;
  migrado = true;
  migrarArmazenamento();
}

/** Prefixo comum, reexportado para quem lista ou apaga os dados do app. */
export { STORAGE_PREFIX };
