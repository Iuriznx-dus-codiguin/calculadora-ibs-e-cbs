/**
 * Versões dos parâmetros da calculadora (sem banco de dados).
 *
 * Como funciona:
 * - O rfData.json é a base e NÃO é editado. Ele já contém tudo até a VERSAO_BASE (v1.1).
 * - Cada versão nova entra no fim desta lista com um `payload` só com o que mudou; o app aplica
 *   os payloads em ordem com mergeData (objetos mesclados, listas substituídas inteiras).
 * - Quem tem o Acesso Vitalício usa sempre a última versão; os demais, a maior versaoMaxima
 *   entre os códigos ativados (veja src/config/access.ts).
 * - Passo a passo para publicar uma versão: docs/ATUALIZAR_PARAMETROS.md.
 */
import type { RFData } from "@/lib/reforma/engine";
import type { DeepPartial } from "@/lib/reforma/merge-data";

export interface VersaoParametros {
  /** "maior.menor", sem zeros à esquerda: "1.0", "1.1", "1.2"… */
  versao: string;
  /** Data de publicação, que também é a data de referência legal (dd/mm/aaaa). */
  data: string;
  /** O que mudou, em frases curtas, para o cliente ler na tela Atualizações. */
  changelog: string[];
  /** Só o que mudou em relação à versão anterior. */
  payload: DeepPartial<RFData>;
}

/** Versão que o rfData.json já incorpora. Payloads até ela não são reaplicados. */
export const VERSAO_BASE = "1.1";

/** Em ordem crescente. A última é a mais recente. */
export const versoes: VersaoParametros[] = [
  {
    versao: "1.0",
    data: "06/12/2026",
    changelog: [
      "Primeira versão online dos parâmetros da reforma tributária (IBS e CBS) de 2026 a 2033.",
      "CBS de referência de 2027 em 11,3%, pelo cálculo do TCU de 28/10/2026.",
    ],
    // Já incorporada ao rfData.json.
    payload: {},
  },
  {
    versao: "1.1",
    data: "09/12/2026",
    changelog: [
      "Novo cenário padrão: proposta do Senado com CBS de 10,5% em 2027, aprovada na CAE em 09/12/2026. Falta a votação no Plenário, que tem até 15/12/2026.",
      "O cálculo do TCU (CBS de 11,3% em 2027) continua disponível como cenário e prevalece se o Plenário não votar até 15/12/2026.",
      "Em 2027 e 2028 a CBS cobrada é 0,1 ponto menor, por causa do IBS-teste de 0,1%.",
    ],
    // Já incorporada ao rfData.json.
    payload: {},
  },
];
