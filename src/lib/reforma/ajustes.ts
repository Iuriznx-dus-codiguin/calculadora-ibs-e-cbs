/**
 * Ajustes do usuário sobre os parâmetros da versão em uso: cenário escolhido, alíquotas do
 * cenário personalizado e parâmetros federais editados. Ficam só no navegador.
 */
import { z } from "zod";
import type { Overrides, RFData, Scenario } from "./engine";
import { taxaSchema } from "./simulacao";

export type ParamKey = keyof RFData["params"];

/**
 * Parâmetros federais editáveis na tela Parâmetros, com rótulo e unidade. Ficam de fora os
 * que o motor não usa (fatorSimples), porque editá-los não mudaria nenhum resultado.
 */
export const PARAMETROS_FEDERAIS: { key: ParamKey; rotulo: string; tipo: "taxa" | "valor" }[] = [
  { key: "pcLp", rotulo: "PIS/Cofins no Lucro Presumido (cumulativo)", tipo: "taxa" },
  { key: "pcLr", rotulo: "PIS/Cofins no Lucro Real (não cumulativo)", tipo: "taxa" },
  { key: "irpj", rotulo: "IRPJ", tipo: "taxa" },
  { key: "adicional", rotulo: "Adicional de IRPJ", tipo: "taxa" },
  { key: "adicionalLimite", rotulo: "Limite mensal sem adicional de IRPJ", tipo: "valor" },
  { key: "csll", rotulo: "CSLL", tipo: "taxa" },
  { key: "credServAntes", rotulo: "Crédito de PIS/Cofins sobre serviços hoje", tipo: "taxa" },
  { key: "credServDepois", rotulo: "Crédito de IBS/CBS sobre serviços", tipo: "taxa" },
  { key: "credIcms", rotulo: "Aproveitamento do crédito de ICMS", tipo: "taxa" },
  { key: "inssMei", rotulo: "INSS do MEI (mensal)", tipo: "valor" },
  { key: "encargos", rotulo: "Encargos sobre a folha", tipo: "taxa" },
  { key: "sublimite", rotulo: "Sublimite do Simples (ICMS/ISS fora do DAS)", tipo: "valor" },
  { key: "limiteSimples", rotulo: "Limite do Simples Nacional", tipo: "valor" },
  { key: "limiteMei", rotulo: "Limite anual do MEI", tipo: "valor" },
  { key: "limiteLucroPresumido", rotulo: "Limite anual do Lucro Presumido", tipo: "valor" },
  { key: "limitePf", rotulo: "Limite anual do autônomo sem IBS/CBS", tipo: "valor" },
];

const valorSchema = z.number().finite().min(0).max(1e12);

const federaisSchema = z
  .record(z.string(), z.unknown())
  .catch({})
  .transform((raw) => {
    const out: Partial<RFData["params"]> = {};
    for (const { key, tipo } of PARAMETROS_FEDERAIS) {
      const parsed = (tipo === "taxa" ? taxaSchema : valorSchema).safeParse(raw[key]);
      if (parsed.success) out[key] = parsed.data;
    }
    return out;
  });

export const personalizadoSchema = z.object({
  cbs2728: taxaSchema,
  cbs2933: taxaSchema,
  ibsRef: taxaSchema,
});
export type CenarioPersonalizado = z.infer<typeof personalizadoSchema>;

export const ajustesSchema = z.object({
  /** Índice do cenário em data.scenarios. */
  cenario: z.number().int().min(0).max(50).catch(0),
  /** null = usar as alíquotas padrão do cenário personalizado da versão. */
  personalizado: personalizadoSchema.nullable().catch(null),
  /** Só os parâmetros que o usuário alterou. */
  federais: federaisSchema,
});
export type Ajustes = z.infer<typeof ajustesSchema>;

export const AJUSTES_PADRAO: Ajustes = { cenario: 0, personalizado: null, federais: {} };

/** Índice do cenário personalizado: o que começa com "Personalizado" ou, na falta, o último. */
export function indicePersonalizado(data: RFData): number {
  const i = data.scenarios.findIndex((s) => s.name.startsWith("Personalizado"));
  return i >= 0 ? i : data.scenarios.length - 1;
}

/** Nome de exibição do cenário (sem a referência às células da planilha). */
export function nomeCenario(scenario: Scenario): string {
  return scenario.name.replace(/\s*\(edite as células amarelas\)\s*$/i, "");
}

/** Cenário válido para os dados da versão (um índice que deixou de existir volta ao padrão). */
export function cenarioValido(ajustes: Ajustes, data: RFData): number {
  return ajustes.cenario < data.scenarios.length ? ajustes.cenario : 0;
}

/** Converte os ajustes no formato de sobrescrita aceito pelo motor. */
export function paraOverrides(ajustes: Ajustes, data: RFData): Overrides {
  const scenarioIndex = cenarioValido(ajustes, data);
  const overrides: Overrides = { scenarioIndex };
  if (scenarioIndex === indicePersonalizado(data) && ajustes.personalizado) {
    overrides.customScenario = { ...ajustes.personalizado };
  }
  if (Object.keys(ajustes.federais).length) overrides.params = { ...ajustes.federais };
  return overrides;
}
