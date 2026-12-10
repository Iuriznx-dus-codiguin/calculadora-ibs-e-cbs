/**
 * Entradas da Calculadora: esquema de validação (zod), valores iniciais e conversão para o
 * formato do motor. Este arquivo não calcula imposto: só valida e repassa dados ao engine.ts.
 */
import { z } from "zod";
import type {
  Anexo,
  Ano,
  CalcInput,
  OpcaoSimples,
  RFData,
  Regime,
  Sector,
  TipoMei,
} from "./engine";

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

/* ------------------------------------------------------------------ ajustes avançados */

/** Módulo A: parte do faturamento em cada tratamento (soma 100%). */
export const linhaMixSchema = z.object({
  tratamento: z.string().min(1).max(200),
  pct: taxaSchema,
});
export type LinhaMix = z.infer<typeof linhaMixSchema>;

/** Módulo B: tipos de fornecedor, parte das compras e crédito aproveitado de cada um. */
export const TIPOS_FORNECEDOR = [
  "Regime regular (Lucro Presumido ou Real)",
  "Simples Nacional com IBS/CBS fora do DAS",
  "Simples Nacional com IBS/CBS dentro do DAS",
  "MEI, pessoa física ou compra sem nota",
] as const;
export type TipoFornecedor = (typeof TIPOS_FORNECEDOR)[number];

export const linhaFornecedorSchema = z.object({
  tipo: z.enum(TIPOS_FORNECEDOR),
  /** Parte das compras com crédito feitas deste tipo de fornecedor. */
  participacao: taxaSchema,
  /** Parte do crédito cheio que de fato é aproveitada. */
  credito: taxaSchema,
});
export type LinhaFornecedor = z.infer<typeof linhaFornecedorSchema>;

/**
 * Padrões do Módulo B. Crédito cheio para quem recolhe IBS/CBS por fora; 0% para quem recolhe
 * dentro do DAS ou não emite nota — padrão conservador, que o usuário ajusta com o seu dado real.
 */
export const FORNECEDORES_PADRAO: LinhaFornecedor[] = [
  { tipo: TIPOS_FORNECEDOR[0], participacao: 1, credito: 1 },
  { tipo: TIPOS_FORNECEDOR[1], participacao: 0, credito: 1 },
  { tipo: TIPOS_FORNECEDOR[2], participacao: 0, credito: 0 },
  { tipo: TIPOS_FORNECEDOR[3], participacao: 0, credito: 0 },
];

/** Módulo C: parte das vendas com ICMS-ST; 30% quando o usuário ativa o módulo. */
export const PST_PADRAO = 0.3;

/** Máximo de linhas do Módulo A (mix de tratamentos). */
export const MAX_LINHAS_MIX = 20;

export const avancadoSchema = z.object({
  mixAtivo: z.boolean().catch(false),
  mix: z.array(linhaMixSchema).max(MAX_LINHAS_MIX).catch([]),
  fornecedoresAtivo: z.boolean().catch(false),
  fornecedores: z
    .array(linhaFornecedorSchema)
    .catch(FORNECEDORES_PADRAO)
    .transform((linhas) =>
      // Garante uma linha para cada tipo, na ordem padrão.
      FORNECEDORES_PADRAO.map((padrao) => linhas.find((l) => l.tipo === padrao.tipo) ?? padrao),
    ),
  stAtivo: z.boolean().catch(false),
  pst: taxaSchema.catch(PST_PADRAO),
});
export type Avancado = z.infer<typeof avancadoSchema>;

export const AVANCADO_PADRAO: Avancado = {
  mixAtivo: false,
  mix: [],
  fornecedoresAtivo: false,
  fornecedores: FORNECEDORES_PADRAO,
  stAtivo: false,
  pst: PST_PADRAO,
};

const TOLERANCIA_SOMA = 0.0001;

export function somaPercentuais(valores: number[]): number {
  return valores.reduce((total, v) => total + v, 0);
}

/** A soma é 100% (com tolerância de arredondamento)? */
export function somaFechada(valores: number[]): boolean {
  return Math.abs(somaPercentuais(valores) - 1) < TOLERANCIA_SOMA;
}

/** Módulo A válido: ao menos uma linha, tratamentos existentes e soma de 100%. */
export function mixValido(mix: LinhaMix[], data: RFData): boolean {
  return (
    mix.length > 0 &&
    mix.every((l) => data.treatments.some((t) => t.name === l.tratamento)) &&
    somaFechada(mix.map((l) => l.pct))
  );
}

/** Módulo B: média do crédito aproveitado ponderada pela participação nas compras (credFator). */
export function credFatorPonderado(fornecedores: LinhaFornecedor[]): number | null {
  if (!somaFechada(fornecedores.map((f) => f.participacao))) return null;
  return fornecedores.reduce((total, f) => total + f.participacao * f.credito, 0);
}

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
  /** Alíquota efetiva de ICMS; null = padrão do setor. */
  icms: taxaSchema.nullable().catch(null),
  /** Alíquota efetiva de ISS; null = padrão do setor. */
  iss: taxaSchema.nullable().catch(null),
  /** IPI médio pago hoje sobre o faturamento. */
  ipi: taxaSchema.catch(0),
  avancado: avancadoSchema.catch(AVANCADO_PADRAO),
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
  icms: null,
  iss: null,
  ipi: 0,
  avancado: AVANCADO_PADRAO,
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

/** Anos que a Calculadora oferece para comparação com hoje. */
export const ANOS_COMPARACAO = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033] as const;
export type AnoComparacao = (typeof ANOS_COMPARACAO)[number];

/** "Hoje" contra "hoje" não compara nada: um estado antigo com HOJE passa a mostrar 2033. */
export function anoComparacao(ano: Ano): AnoComparacao {
  return ano === "HOJE" ? 2033 : ano;
}

/**
 * Quais campos fazem sentido para o regime, o setor e a receita informados. A tela mostra só
 * esses campos, e `paraCalcInput` neutraliza os opcionais escondidos, para que o resultado
 * corresponda sempre ao que está na tela. Não calcula imposto.
 */
export interface CamposDoRegime {
  /** Simples acima do sublimite: ICMS e ISS saem do DAS. */
  simplesForaDoSublimite: boolean;
  /** Compras com crédito (e os Módulos A e B) influenciam o resultado. */
  compras: boolean;
  icms: boolean;
  iss: boolean;
  ipi: boolean;
  margem: boolean;
  simples: boolean;
  mei: boolean;
  /** Módulo C (ICMS-ST). */
  st: boolean;
}

export function camposDoRegime(
  entrada: Pick<Entrada, "regime" | "rbt12" | "opcao">,
  setor: Pick<Sector, "tipo"> | undefined,
  params: Pick<RFData["params"], "sublimite">,
): CamposDoRegime {
  const { regime } = entrada;
  const simples = regime === "Simples Nacional";
  const simplesForaDoSublimite = simples && entrada.rbt12 > params.sublimite;
  const pessoaFisica = regime === "Autônomo (Pessoa Física)";
  const tributosAtuaisPorFora =
    regime === "Lucro Presumido" || regime === "Lucro Real" || simplesForaDoSublimite;
  const compras =
    regime === "Lucro Presumido" ||
    regime === "Lucro Real" ||
    pessoaFisica ||
    (simples && (entrada.opcao === "Regime regular (híbrido)" || simplesForaDoSublimite));
  const icms = tributosAtuaisPorFora && setor?.tipo === "ICMS";
  return {
    simplesForaDoSublimite,
    compras,
    icms,
    iss: pessoaFisica || (tributosAtuaisPorFora && setor?.tipo === "ISS"),
    ipi: tributosAtuaisPorFora,
    margem: regime === "Lucro Real",
    simples,
    mei: regime === "MEI",
    st: icms,
  };
}

/**
 * Converte a entrada validada no formato do motor, conferindo o setor contra os dados da versão
 * em uso (um setor removido numa versão nova volta ao primeiro da lista). Ajustes avançados só
 * entram quando ativos, válidos (soma de 100%) e aplicáveis ao regime; campos opcionais
 * escondidos pela tela não entram no cálculo.
 */
export function paraCalcInput(
  entrada: Entrada,
  data: RFData,
  params: Pick<RFData["params"], "sublimite"> = data.params,
): CalcInput {
  const setorDados = data.sectors.find((s) => s.name === entrada.setor) ?? data.sectors[0];
  const setor = setorDados?.name ?? entrada.setor;
  const campos = camposDoRegime(entrada, setorDados, params);
  const { avancado } = entrada;
  const mix =
    campos.compras && avancado.mixAtivo && mixValido(avancado.mix, data) ? avancado.mix : null;
  const credFator =
    campos.compras && avancado.fornecedoresAtivo
      ? (credFatorPonderado(avancado.fornecedores) ?? 1)
      : 1;
  return {
    icms: campos.icms ? entrada.icms : null,
    iss: campos.iss ? entrada.iss : null,
    ipi: campos.ipi ? entrada.ipi : 0,
    mix: mix ? mix.map((l) => ({ tratamento: l.tratamento, pct: l.pct })) : null,
    credFator,
    pst: campos.st && avancado.stAtivo ? avancado.pst : 0,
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
