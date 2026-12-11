/**
 * Esquema zod do formato do rfData.json. Usado nos testes para garantir que toda versão publicada
 * em src/data/versoes.ts produz dados completos e coerentes para o motor.
 */
import { z } from "zod";
import { ANEXOS, OPCOES_SIMPLES, REGIMES, TIPOS_MEI } from "./simulacao";

const taxa = z.number().finite().min(0).max(1);
const anoChave = z.enum(["HOJE", "2026", "2027", "2028", "2029", "2030", "2031", "2032", "2033"]);
const porAno = z.record(anoChave, taxa);
const porAnoParcial = z.partialRecord(anoChave, taxa);

const tabelaSimples = z.object({
  aliq: z.array(z.number().min(0).max(100)).length(6),
  pd: z.array(z.number().min(0)).length(6),
  shPisCofins: z.array(z.number().min(0).max(100)).length(6),
  shIcmsIss: z.array(z.number().min(0).max(100)).length(6),
});

export const rfDataSchema = z
  .object({
    brand: z.string().min(1),
    version: z.string().min(1),
    scenarios: z
      .array(
        z.object({
          name: z.string().min(1),
          cbs2728: taxa,
          cbs2933: taxa,
          ibsRef: taxa,
          note: z.string(),
        }),
      )
      .min(1),
    years: z.tuple([
      z.literal("HOJE"),
      z.literal(2026),
      z.literal(2027),
      z.literal(2028),
      z.literal(2029),
      z.literal(2030),
      z.literal(2031),
      z.literal(2032),
      z.literal(2033),
    ]),
    phase: porAno,
    pc: porAno,
    res: porAno,
    ipi: porAno,
    test: porAnoParcial,
    treatments: z
      .array(
        z.object({
          name: z.string().min(1),
          reduction: taxa,
          keepCredit: z.boolean(),
          legal: z.string(),
          who: z.string(),
        }),
      )
      .min(1),
    sectors: z
      .array(
        z.object({
          name: z.string().min(1),
          tipo: z.enum(["ICMS", "ISS"]),
          icms: taxa,
          iss: taxa,
          treatment: z.string(),
          presIrpj: taxa,
          presCsll: taxa,
          note: z.string(),
        }),
      )
      .min(1),
    params: z.object({
      pcLp: taxa,
      pcLr: taxa,
      irpj: taxa,
      adicional: taxa,
      adicionalLimite: z.number().min(0),
      csll: taxa,
      sublimite: z.number().min(0),
      limitePf: z.number().min(0),
      credServAntes: taxa,
      credServDepois: taxa,
      credIcms: taxa,
      inssMei: z.number().min(0),
      fatorSimples: taxa,
      encargos: taxa,
      limiteMei: z.number().min(0),
      limiteLucroPresumido: z.number().min(0),
      limiteSimples: z.number().min(0),
    }),
    simples: z.object({
      I: tabelaSimples,
      II: tabelaSimples,
      III: tabelaSimples,
      IV: tabelaSimples,
      V: tabelaSimples,
    }),
    faixasInf: z.array(z.number().min(0)).length(6),
    faixasSup: z.array(z.number().min(0)).length(6),
    mei: z.record(
      anoChave,
      z.object({
        icms: z.number().min(0),
        iss: z.number().min(0),
        cbs: z.number().min(0),
        ibs: z.number().min(0),
      }),
    ),
    groups: z
      .array(
        z.object({
          name: z.string().min(1),
          examples: z.string(),
          treatment: z.string(),
          legal: z.string(),
          proof: z.string(),
          alert: z.string(),
          review: z.boolean(),
        }),
      )
      .min(1),
    regimes: z.array(z.enum(REGIMES)).min(1),
    anexos: z.array(z.enum(ANEXOS)).min(1),
    opcoesSimples: z.array(z.enum(OPCOES_SIMPLES)).min(1),
    tiposMei: z.array(z.enum(TIPOS_MEI)).min(1),
  })
  .superRefine((data, ctx) => {
    const tratamentos = new Set(data.treatments.map((t) => t.name));
    for (const s of data.sectors)
      if (!tratamentos.has(s.treatment))
        ctx.addIssue({
          code: "custom",
          message: `Setor "${s.name}" usa tratamento inexistente: ${s.treatment}`,
        });
    for (const g of data.groups)
      if (!tratamentos.has(g.treatment))
        ctx.addIssue({
          code: "custom",
          message: `Grupo "${g.name}" usa tratamento inexistente: ${g.treatment}`,
        });
  });
