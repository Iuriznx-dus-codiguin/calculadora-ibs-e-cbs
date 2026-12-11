/**
 * Escolha da versão de parâmetros e montagem dos dados de cada versão.
 */
import { VERSAO_BASE, versoes as versoesPublicadas, type VersaoParametros } from "@/data/versoes";
import type { RFData } from "./engine";
import { mergeData } from "./merge-data";
import rfData from "./rfData.json";

/** Dados originais (rfData.json), tratados como somente leitura. */
export const dadosBase = rfData as unknown as RFData;

const FORMATO_VERSAO = /^(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export function versaoValida(versao: string): boolean {
  return FORMATO_VERSAO.test(versao);
}

/** Compara "maior.menor" numericamente: "1.10" > "1.9". Negativo se a < b. */
export function compararVersoes(a: string, b: string): number {
  const [aMaior = 0, aMenor = 0] = a.split(".").map(Number);
  const [bMaior = 0, bMenor = 0] = b.split(".").map(Number);
  return aMaior - bMaior || aMenor - bMenor;
}

export function rotuloVersao(v: Pick<VersaoParametros, "versao" | "data">): string {
  return `v${v.versao} — ${v.data}`;
}

export function versaoMaisRecente(lista: VersaoParametros[] = versoesPublicadas): VersaoParametros {
  const ultima = lista.at(-1);
  if (!ultima) throw new Error("Nenhuma versão de parâmetros publicada.");
  return ultima;
}

export interface CodigoComVersao {
  produtos: readonly string[];
  versaoMaxima: string;
}

/**
 * Regra de versão: com o Acesso Vitalício, a mais recente; sem ele, a maior versaoMaxima entre os
 * códigos ativados (limitada às versões publicadas). Sem código ativo, null.
 */
export function escolherVersao(
  codigos: readonly CodigoComVersao[],
  lista: VersaoParametros[] = versoesPublicadas,
): VersaoParametros | null {
  if (!codigos.length || !lista.length) return null;
  const maisRecente = versaoMaisRecente(lista);
  if (codigos.some((c) => c.produtos.includes("lifetime"))) return maisRecente;
  const teto = codigos
    .map((c) => c.versaoMaxima)
    .reduce((maior, v) => (compararVersoes(v, maior) > 0 ? v : maior));
  const permitidas = lista.filter((v) => compararVersoes(v.versao, teto) <= 0);
  return permitidas.at(-1) ?? lista[0] ?? null;
}

const cache = new Map<string, RFData>();

/**
 * Dados de uma versão: o rfData.json com os payloads das versões posteriores à base aplicados
 * em ordem, até a versão pedida.
 */
export function dadosDaVersao(
  versao: string,
  lista: VersaoParametros[] = versoesPublicadas,
  base: RFData = dadosBase,
  versaoBase: string = VERSAO_BASE,
): RFData {
  const usaCache = lista === versoesPublicadas && base === dadosBase && versaoBase === VERSAO_BASE;
  const emCache = usaCache ? cache.get(versao) : undefined;
  if (emCache) return emCache;
  let dados = base;
  for (const v of lista) {
    if (compararVersoes(v.versao, versaoBase) <= 0) continue;
    if (compararVersoes(v.versao, versao) > 0) break;
    dados = mergeData(dados, v.payload);
  }
  if (usaCache) cache.set(versao, dados);
  return dados;
}

/** Versões mais novas que a do usuário (as que o código dele não inclui). */
export function versoesNaoIncluidas(
  atual: VersaoParametros,
  lista: VersaoParametros[] = versoesPublicadas,
): VersaoParametros[] {
  return lista.filter((v) => compararVersoes(v.versao, atual.versao) > 0);
}
