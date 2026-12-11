/**
 * Planejamento tributário: entradas salvas (zod), padrões e conversão para engine.plan().
 * Não calcula imposto: o cálculo é todo do motor.
 */
import { z } from "zod";
import type { Engine, RFData } from "../engine";
import { brl } from "../format";
import { ANEXOS, ANOS_COMPARACAO, TIPOS_MEI, dinheiroSchema, taxaSchema } from "../simulacao";
import { defineStore } from "../storage";

export const planejamentoSchema = z.object({
  setor: z.string().min(1).max(200).catch("Serviços em geral"),
  R: dinheiroSchema.catch(100000),
  Cb: dinheiroSchema.catch(5000),
  Cs: dinheiroSchema.catch(15000),
  /** Folha de salários mensal (com pró-labore), usada no Fator R e nos encargos. */
  folha: dinheiroSchema.catch(22000),
  ipi: taxaSchema.catch(0),
  margem: taxaSchema.catch(0.1),
  rbt12: dinheiroSchema.catch(1200000),
  /** A atividade está sujeita ao Fator R (Anexo III ou V conforme a folha). */
  fatorR: z.boolean().catch(true),
  anexo: z.enum(ANEXOS).catch("III"),
  tipoMei: z.enum(TIPOS_MEI).catch("Serviços"),
  ano: z.literal(ANOS_COMPARACAO).catch(2027),
});
export type EstadoPlanejamento = z.infer<typeof planejamentoSchema>;

export const PLANEJAMENTO_PADRAO: EstadoPlanejamento = {
  setor: "Serviços em geral",
  R: 100000,
  Cb: 5000,
  Cs: 15000,
  folha: 22000,
  ipi: 0,
  margem: 0.1,
  rbt12: 1200000,
  fatorR: true,
  anexo: "III",
  tipoMei: "Serviços",
  ano: 2027,
};

export const planejamentoStore = defineStore({
  name: "planejamento",
  schema: planejamentoSchema,
  fallback: () => ({ ...PLANEJAMENTO_PADRAO }),
});

/** Entrada do motor; um setor que não existe na versão volta ao primeiro da lista. */
export function paraPlanInput(estado: EstadoPlanejamento, data: RFData) {
  const setor = data.sectors.some((s) => s.name === estado.setor)
    ? estado.setor
    : (data.sectors[0]?.name ?? estado.setor);
  return { ...estado, setor };
}

export type LinhaPlano = ReturnType<Engine["plan"]>["rows"][number];

/** Por que o regime não aparece no ranking: explica o limite do motor, não recalcula nada. */
export function motivoIndisponivel(linha: LinhaPlano, params: Engine["params"]): string {
  switch (linha.key) {
    case "SD":
    case "SH":
      return `RBT12 acima do limite do Simples (${brl(params.limiteSimples)}).`;
    case "LP":
      return `Faturamento anual acima do limite do Presumido (${brl(params.limiteLucroPresumido)}).`;
    case "MEI":
      return `Faturamento acima do limite anual do MEI (${brl(params.limiteMei)}).`;
    default:
      return "Indisponível neste caso.";
  }
}
