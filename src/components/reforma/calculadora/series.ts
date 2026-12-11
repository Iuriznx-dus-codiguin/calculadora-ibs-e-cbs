/**
 * Organiza a linha do tempo do motor para o gráfico e a tabela. Só agrupa e soma valores que o
 * motor já calculou (para exibição); não calcula imposto.
 */
import type { Ano, CalcResult } from "@/lib/reforma/engine";
import type { ColunaGrafico, SerieGrafico } from "@/components/reforma/comum/grafico-anual";

export type LinhaAnual = CalcResult & { ano: Ano };

/** Ordem de empilhamento, de baixo para cima. Cada série mantém a mesma cor em qualquer regime. */
export const SERIES_CALCULADORA: SerieGrafico[] = [
  { chave: "irpjCsll", rotulo: "IRPJ e CSLL", cor: "var(--serie-irpj)" },
  { chave: "atuais", rotulo: "Tributos atuais e DAS", cor: "var(--serie-atuais)" },
  { chave: "cbs", rotulo: "CBS", cor: "var(--serie-cbs)" },
  { chave: "ibs", rotulo: "IBS", cor: "var(--serie-ibs)" },
];

export const rotuloAno = (ano: Ano) => (ano === "HOJE" ? "Hoje" : String(ano));

/** ICMS + ISS + IPI + PIS/Cofins + DAS de um ano, já calculados pelo motor. */
export const tributosAtuais = (linha: CalcResult) =>
  linha.icms + linha.iss + linha.ipi + linha.pc + linha.das;

export function colunasDoGrafico(linhas: LinhaAnual[]): ColunaGrafico[] {
  return linhas.map((linha) => ({
    chave: String(linha.ano),
    rotulo: rotuloAno(linha.ano),
    rotuloCurto: linha.ano === "HOJE" ? "Hoje" : String(linha.ano).slice(2),
    valores: {
      irpjCsll: linha.irpjCsll,
      atuais: tributosAtuais(linha),
      cbs: linha.cbs,
      ibs: linha.ibs,
    },
    total: linha.total,
    carga: linha.pct,
  }));
}

/** Colunas da tabela anual; as que ficam zeradas em todos os anos são escondidas. */
export const COLUNAS_TABELA = [
  { chave: "icms", rotulo: "ICMS" },
  { chave: "iss", rotulo: "ISS" },
  { chave: "ipi", rotulo: "IPI" },
  { chave: "pc", rotulo: "PIS/Cofins" },
  { chave: "das", rotulo: "DAS" },
  { chave: "cbs", rotulo: "CBS" },
  { chave: "ibs", rotulo: "IBS" },
  { chave: "irpjCsll", rotulo: "IRPJ e CSLL" },
] as const satisfies readonly { chave: keyof CalcResult; rotulo: string }[];

export function colunasComValor(linhas: LinhaAnual[]) {
  return COLUNAS_TABELA.filter((coluna) =>
    linhas.some((linha) => Math.abs(linha[coluna.chave]) >= 0.005),
  );
}
