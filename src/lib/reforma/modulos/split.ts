/**
 * Split payment: entradas salvas (zod), padrões da planilha e conversão para engine.split().
 * Não calcula imposto: o cálculo é todo do motor.
 */
import { z } from "zod";
import type { RFData } from "../engine";
import { dinheiroSchema, somaFechada, taxaSchema } from "../simulacao";
import { defineStore } from "../storage";

export const ANOS_SPLIT = [2027, 2028, 2029, 2030, 2031, 2032, 2033] as const;
export type AnoSplit = (typeof ANOS_SPLIT)[number];

export const MEIOS_PAGAMENTO = [
  "Pix e transferência",
  "Cartão de débito",
  "Cartão de crédito à vista",
  "Cartão de crédito parcelado",
  "Boleto",
  "Dinheiro",
] as const;
export type MeioPagamento = (typeof MEIOS_PAGAMENTO)[number];

/** Prazo em dias (0 a 1 ano). */
const diasSchema = z.number().int().min(0).max(365);

export const linhaMeioSchema = z.object({
  meio: z.enum(MEIOS_PAGAMENTO),
  /** Parte das vendas recebida por este meio. */
  pct: taxaSchema,
  /** Prazo médio de recebimento, em dias. */
  prazo: diasSchema,
  /** O meio passa pelo split (dinheiro em espécie não passa). */
  split: z.boolean(),
});
export type LinhaMeio = z.infer<typeof linhaMeioSchema>;

/** Mix padrão da planilha: Pix 35%, débito 10%, crédito à vista 25%, parcelado 15%, boleto 10%, dinheiro 5%. */
export const MIX_PADRAO: LinhaMeio[] = [
  { meio: "Pix e transferência", pct: 0.35, prazo: 0, split: true },
  { meio: "Cartão de débito", pct: 0.1, prazo: 1, split: true },
  { meio: "Cartão de crédito à vista", pct: 0.25, prazo: 30, split: true },
  { meio: "Cartão de crédito parcelado", pct: 0.15, prazo: 75, split: true },
  { meio: "Boleto", pct: 0.1, prazo: 30, split: true },
  { meio: "Dinheiro", pct: 0.05, prazo: 0, split: false },
];

export const splitSchema = z.object({
  /** Faturamento mensal. */
  R: dinheiroSchema.catch(500000),
  /** Compras mensais com crédito de IBS/CBS. */
  C: dinheiroSchema.catch(200000),
  tratamento: z.string().min(1).max(200).catch("Padrão (sem redução)"),
  ano: z.literal(ANOS_SPLIT).catch(2027),
  /**
   * Dias, em média, entre a venda e o recolhimento do imposto hoje (venda no mês, guia no mês
   * seguinte ≈ 40). Com o split, o imposto sai na liquidação: a folga entre os dois prazos vira
   * capital de giro.
   */
  prazoRecHoje: diasSchema.catch(40),
  /** Dias até o crédito não abatido na retenção ser devolvido ou compensado. */
  diasCredito: diasSchema.catch(30),
  /** Custo do capital de giro, ao mês. */
  taxaMes: taxaSchema.catch(0.02),
  /** Modelo personalizado: parte do crédito abatida na retenção. */
  crPersonalizado: taxaSchema.catch(0.5),
  mix: z
    .array(linhaMeioSchema)
    .catch(MIX_PADRAO)
    .transform((linhas) =>
      MIX_PADRAO.map((padrao) => linhas.find((l) => l.meio === padrao.meio) ?? padrao),
    ),
});
export type EstadoSplit = z.infer<typeof splitSchema>;

export const SPLIT_PADRAO: EstadoSplit = {
  R: 500000,
  C: 200000,
  tratamento: "Padrão (sem redução)",
  ano: 2027,
  prazoRecHoje: 40,
  diasCredito: 30,
  taxaMes: 0.02,
  crPersonalizado: 0.5,
  mix: MIX_PADRAO,
};

export const splitStore = defineStore({
  name: "split",
  schema: splitSchema,
  fallback: () => structuredClone(SPLIT_PADRAO),
});

export const mixSplitValido = (mix: LinhaMeio[]) => somaFechada(mix.map((l) => l.pct));

/** Entrada do motor; um tratamento que não existe na versão volta ao primeiro da lista. */
export function paraSplitInput(estado: EstadoSplit, data: RFData) {
  const tratamento = data.treatments.some((t) => t.name === estado.tratamento)
    ? estado.tratamento
    : (data.treatments[0]?.name ?? estado.tratamento);
  return {
    R: estado.R,
    C: estado.C,
    tratamento,
    ano: estado.ano,
    prazoRecHoje: estado.prazoRecHoje,
    diasCredito: estado.diasCredito,
    taxaMes: estado.taxaMes,
    crPersonalizado: estado.crPersonalizado,
    mix: estado.mix.map((l) => ({ meio: l.meio, pct: l.pct, prazo: l.prazo, split: l.split })),
  };
}
