/**
 * Textos da Linha do tempo gerados a partir do rfData (pc, res, ipi, test, phase): uma versão
 * nova dos parâmetros atualiza a tela sem mudar código.
 */
import type { Ano, RFData } from "@/lib/reforma/engine";
import { percent } from "@/lib/reforma/format";

export type AnoDaReforma = Exclude<Ano, "HOJE">;

/** Fator do rfData (1 = cobrado integralmente, 0 = extinto) em texto. */
export function descreverFator(fator: number) {
  if (fator >= 1) return "Cobrado integralmente";
  if (fator <= 0) return "Extinto";
  return `${percent(fator, 0)} das alíquotas de hoje`;
}

export const fator = (tabela: Record<string, number>, ano: Ano) => tabela[String(ano)] ?? 0;

/**
 * Título do ano a partir do que mudou nos dados em relação ao ano anterior. Tudo vem do
 * rfData (pc, res, ipi, test, phase), então uma versão nova dos parâmetros atualiza o texto.
 */
export function marcosDoAno(data: RFData, ano: AnoDaReforma, anterior: Ano): string[] {
  const marcos: string[] = [];
  if (fator(data.test, ano) > 0) marcos.push("Ano de teste do IBS e da CBS");
  const pcAntes = fator(data.pc, anterior);
  const pcAgora = fator(data.pc, ano);
  if (pcAntes > 0 && pcAgora <= 0) marcos.push("PIS e Cofins dão lugar à CBS");
  if (fator(data.ipi, anterior) > 0 && fator(data.ipi, ano) <= 0) marcos.push("IPI zerado");
  const resAntes = fator(data.res, anterior);
  const resAgora = fator(data.res, ano);
  if (resAgora <= 0 && resAntes > 0) marcos.push("ICMS e ISS deixam de existir");
  else if (resAgora < resAntes) marcos.push(`ICMS e ISS caem para ${percent(resAgora, 0)}`);
  const faseAntes = fator(data.phase, anterior);
  const faseAgora = fator(data.phase, ano);
  if (faseAgora >= 1 && faseAntes < 1) marcos.push("IBS cobrado integralmente");
  else if (faseAgora > faseAntes) marcos.push(`IBS em ${percent(faseAgora, 0)} da referência`);
  return marcos.length ? marcos : ["Mesmas regras do ano anterior"];
}
