/** Formatação pt-BR (Intl) usada em toda a interface. Só formata: não calcula imposto. */

/** Evita "-R$ 0,00" para resíduos de arredondamento. */
const semZeroNegativo = (value: number) => (Math.abs(value) < 0.005 ? 0 : value);

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const moedaCompacta = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  // Mínimo explícito: sem ele, alguns motores de Intl mostram "500,0 mil".
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

export const brl = (value: number) => moeda.format(semZeroNegativo(value));

/** "R$ 10 mil", "R$ 1,2 mi" — para eixos de gráfico. */
export const brlCompacto = (value: number) => moedaCompacta.format(semZeroNegativo(value));

const numeroCompactoFmt = new Intl.NumberFormat("pt-BR", {
  notation: "compact",
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

/** "10 mil", "1,2 mi" — rótulos de eixo sem o símbolo da moeda. */
export const numeroCompacto = (value: number) => numeroCompactoFmt.format(semZeroNegativo(value));

export const percent = (value: number, casas = 1) =>
  new Intl.NumberFormat("pt-BR", {
    style: "percent",
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  }).format(Math.abs(value) < 0.00005 ? 0 : value);

export const numero = (value: number, casas = 0) =>
  new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  }).format(value);

/** Até `casas` decimais, sem zeros à direita: 40 → "40"; 12,5 → "12,5". */
export const numeroAte = (value: number, casas = 2) =>
  new Intl.NumberFormat("pt-BR", { maximumFractionDigits: casas }).format(value);

/** "+" para positivos (o Intl já coloca "-" nos negativos). */
export const sinal = (value: number) => (semZeroNegativo(value) > 0 ? "+" : "");

/** Diferença entre duas cargas (decimais) em pontos percentuais: 0,081 → "+8,1 p.p.". */
export const pontosPercentuais = (delta: number) => {
  const pontos = Math.abs(delta * 100) < 0.05 ? 0 : delta * 100;
  return `${pontos > 0 ? "+" : ""}${numero(pontos, 1)} p.p.`;
};

/** Rodapé obrigatório das telas de resultado. */
export const avisoEducativo = (dataReferencia: string) =>
  `Estimativa educativa baseada na legislação e nas decisões até ${dataReferencia} e nos parâmetros da versão vigente. Não substitui a orientação de um contador.`;

/**
 * Converte texto digitado em pt-BR em número: "1.234,56" → 1234.56; "100.000" → 100000;
 * "12,5" → 12.5. Sem vírgula, um único ponto seguido de 1 ou 2 dígitos é decimal ("12.5").
 * Devolve null quando não é número.
 */
export function lerNumero(texto: string): number | null {
  const limpo = texto.trim().replace(/\s|R\$|%/g, "");
  if (!limpo) return null;
  let valor: number;
  if (limpo.includes(",")) valor = Number(limpo.replace(/\./g, "").replace(",", "."));
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(limpo)) valor = Number(limpo.replace(/\./g, ""));
  else valor = Number(limpo);
  return Number.isFinite(valor) ? valor : null;
}
