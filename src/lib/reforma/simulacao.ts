/**
 * Entradas da Calculadora: esquema de validação (zod), valores iniciais e conversão para o
 * formato do motor. Este arquivo não calcula imposto: só valida e repassa dados ao engine.ts.
 */
import { z } from "zod";
import type { Anexo, Ano, CalcInput, OpcaoSimples, RFData, Regime, TipoMei } from "./engine";

export const REGIMES = [
  "MEI",
  "Simples Nacional",
  "Lucro Presumido",
  "Lucro Real",
  "Autônomo (Pessoa Física)",
] as const satisfies readonly Regime[];
export const ANEXOS = ["I", "II", "III", "IV", "V"] as const satisfies readonly Anexo[];
export const OPCOES_SIMPLES = [
  "Dentro do DAS",
  "Regime regular (híbrido)",
] as const satisfies readonly OpcaoSimples[];
export const TIPOS_MEI = [
  "Comércio/Indústria",
  "Serviços",
  "Comércio e serviços",
] as const satisfies readonly TipoMei[];
export const ANOS = [
  "HOJE",
  2026,
  2027,
  2028,
  2029,
  2030,
  2031,
  2032,
  2033,
] as const satisfies readonly Ano[];

/** Valor em reais: finito, não negativo e com teto para evitar números absurdos. */
export const dinheiroSchema = z.number().finite().min(0).max(1e12);
/** Taxa decimal entre 0 e 1 (0,18 = 18%). */
export const taxaSchema = z.number().finite().min(0).max(1);
export const anoSchema = z.literal(ANOS);

/**
 * Estado da Calculadora salvo no navegador. Cada campo tem um valor de reserva (.catch):
 * um campo danificado volta ao padrão sem descartar os demais.
 */
export const entradaSchema = z.object({
  regime: z.enum(REGIMES).catch("Lucro Presumido"),
  setor: z.string().min(1).max(200).catch("Serviços em geral"),
  R: dinheiroSchema.catch(100000),
  Cb: dinheiroSchema.catch(5000),
  Cs: dinheiroSchema.catch(15000),
  rbt12: dinheiroSchema.catch(1200000),
  anexo: z.enum(ANEXOS).catch("III"),
  opcao: z.enum(OPCOES_SIMPLES).catch("Dentro do DAS"),
  tipoMei: z.enum(TIPOS_MEI).catch("Serviços"),
  margem: taxaSchema.catch(0.1),
});
export type Entrada = z.infer<typeof entradaSchema>;

export const ENTRADA_INICIAL: Entrada = {
  regime: "Lucro Presumido",
  setor: "Serviços em geral",
  R: 100000,
  Cb: 5000,
  Cs: 15000,
  rbt12: 1200000,
  anexo: "III",
  opcao: "Dentro do DAS",
  tipoMei: "Serviços",
  margem: 0.1,
};

export const estadoCalculadoraSchema = z.object({
  entrada: entradaSchema,
  ano: anoSchema.catch(2033),
});
export type EstadoCalculadora = z.infer<typeof estadoCalculadoraSchema>;

export const ESTADO_CALCULADORA_INICIAL: EstadoCalculadora = {
  entrada: ENTRADA_INICIAL,
  ano: 2033,
};

/**
 * Converte a entrada validada no formato do motor, conferindo o setor contra os dados da versão
 * em uso (um setor removido numa versão nova volta ao primeiro da lista).
 */
export function paraCalcInput(entrada: Entrada, data: RFData): CalcInput {
  const setor = data.sectors.some((s) => s.name === entrada.setor)
    ? entrada.setor
    : (data.sectors[0]?.name ?? entrada.setor);
  return {
    regime: entrada.regime,
    setor,
    R: entrada.R,
    Cb: entrada.Cb,
    Cs: entrada.Cs,
    rbt12: entrada.rbt12,
    anexo: entrada.anexo,
    opcao: entrada.opcao,
    tipoMei: entrada.tipoMei,
    margem: entrada.margem,
  };
}
