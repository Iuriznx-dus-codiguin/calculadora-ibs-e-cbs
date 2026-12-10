/**
 * Comparador item a item: itens e configuração salvos (zod), exemplos da planilha e
 * importação/exportação em CSV. Não calcula imposto: o cálculo é todo do motor (engine.compare).
 */
import { z } from "zod";
import type { RFData } from "../engine";
import { lerNumero } from "../format";
import { ANEXOS, OPCOES_SIMPLES, dinheiroSchema, taxaSchema } from "../simulacao";
import { defineStore } from "../storage";
import { ANOS_SPLIT } from "./split";

export const MAX_ITENS = 40;
export const TIPOS_ITEM = ["Produto", "Serviço"] as const;
export const TRIBUTOS_ATUAIS = ["ICMS", "ISS", "Nenhum"] as const;
export const REGIMES_COMPARADOR = ["Lucro Presumido", "Lucro Real", "Simples Nacional"] as const;

export const itemSchema = z.object({
  id: z.string().min(1).max(64),
  nome: z.string().trim().min(1).max(80),
  tipo: z.enum(TIPOS_ITEM),
  tratamento: z.string().min(1).max(200),
  /** Preço de venda unitário, sem IBS/CBS. */
  preco: dinheiroSchema,
  /** Custo unitário com crédito. */
  custo: dinheiroSchema,
  /** Quantidade vendida por mês. */
  qtd: z.number().finite().min(0).max(1e9),
  tributoAtual: z.enum(TRIBUTOS_ATUAIS),
  aliqAtual: taxaSchema,
  ipi: taxaSchema,
});
export type ItemComparador = z.infer<typeof itemSchema>;

export const configComparadorSchema = z.object({
  regime: z.enum(REGIMES_COMPARADOR).catch("Lucro Presumido"),
  opcao: z.enum(OPCOES_SIMPLES).catch("Dentro do DAS"),
  rbt12: dinheiroSchema.catch(1200000),
  anexo: z.enum(ANEXOS).catch("III"),
  ano: z.literal(ANOS_SPLIT).catch(2027),
});
export type ConfigComparador = z.infer<typeof configComparadorSchema>;

export function novoId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2, 12);
}

const item = (
  nome: string,
  tipo: ItemComparador["tipo"],
  tratamento: string,
  preco: number,
  custo: number,
  qtd: number,
  tributoAtual: ItemComparador["tributoAtual"],
  aliqAtual: number,
): ItemComparador => ({
  id: `exemplo-${nome.toLowerCase()}`,
  nome,
  tipo,
  tratamento,
  preco,
  custo,
  qtd,
  tributoAtual,
  aliqAtual,
  ipi: 0,
});

/** Os oito itens de exemplo da planilha. */
export const ITENS_EXEMPLO: ItemComparador[] = [
  item("Notebook", "Produto", "Padrão (sem redução)", 4200, 3300, 40, "ICMS", 0.18),
  item("Arroz", "Produto", "Alíquota zero", 28, 21, 900, "ICMS", 0.12),
  item("Medicamento", "Produto", "Redução de 60%", 38, 24, 1500, "ICMS", 0.18),
  item("Refeição", "Produto", "Redução de 40%", 42, 15, 1800, "ICMS", 0.18),
  item("Consultoria", "Serviço", "Padrão (sem redução)", 6500, 800, 25, "ISS", 0.05),
  item("Laudo", "Serviço", "Redução de 30%", 3500, 400, 30, "ISS", 0.05),
  item("SaaS", "Serviço", "Padrão (sem redução)", 390, 60, 220, "ISS", 0.03),
  item("Aula", "Serviço", "Redução de 60%", 180, 20, 260, "ISS", 0.03),
];

export const CONFIG_PADRAO: ConfigComparador = {
  regime: "Lucro Presumido",
  opcao: "Dentro do DAS",
  rbt12: 1200000,
  anexo: "III",
  ano: 2027,
};

/** Itens salvos: um item danificado é descartado sem perder os demais. */
const itensSchema = z
  .array(z.unknown())
  .catch(ITENS_EXEMPLO)
  .transform((lista) =>
    lista
      .flatMap((bruto) => {
        const lido = itemSchema.safeParse(bruto);
        return lido.success ? [lido.data] : [];
      })
      .slice(0, MAX_ITENS),
  );

export const comparadorSchema = z.object({
  config: configComparadorSchema.catch(CONFIG_PADRAO),
  itens: itensSchema,
});
export type EstadoComparador = z.infer<typeof comparadorSchema>;

export const COMPARADOR_PADRAO: EstadoComparador = { config: CONFIG_PADRAO, itens: ITENS_EXEMPLO };

export const comparadorStore = defineStore({
  name: "comparador",
  schema: comparadorSchema,
  fallback: () => structuredClone(COMPARADOR_PADRAO),
});

/** Itens prontos para o motor: tratamento inexistente na versão volta ao padrão. */
export function paraItensDoMotor(itens: ItemComparador[], data: RFData) {
  const padrao = data.treatments[0]?.name ?? "Padrão (sem redução)";
  return itens.map((i) => ({
    nome: i.nome,
    tipo: i.tipo,
    tratamento: data.treatments.some((t) => t.name === i.tratamento) ? i.tratamento : padrao,
    preco: i.preco,
    custo: i.custo,
    qtd: i.qtd,
    tributoAtual: i.tributoAtual,
    aliqAtual: i.aliqAtual,
    ipi: i.ipi,
  }));
}

/* ------------------------------------------------------------------ CSV */

const CABECALHO = [
  "nome",
  "tipo",
  "tratamento",
  "preco",
  "custo",
  "quantidade",
  "tributo_atual",
  "aliquota_atual_pct",
  "ipi_pct",
] as const;
type Coluna = (typeof CABECALHO)[number];

/** Sinônimos aceitos no cabeçalho (sem acento, minúsculas). */
const SINONIMOS: Record<string, Coluna> = {
  nome: "nome",
  item: "nome",
  produto: "nome",
  descricao: "nome",
  tipo: "tipo",
  tratamento: "tratamento",
  preco: "preco",
  preco_venda: "preco",
  custo: "custo",
  quantidade: "quantidade",
  qtd: "quantidade",
  tributo_atual: "tributo_atual",
  tributo: "tributo_atual",
  aliquota_atual_pct: "aliquota_atual_pct",
  aliquota_atual: "aliquota_atual_pct",
  aliquota: "aliquota_atual_pct",
  ipi_pct: "ipi_pct",
  ipi: "ipi_pct",
};

const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");

/** Número sem separador de milhar e com vírgula decimal (ex.: 4200,5). */
const numeroCsv = (v: number) => String(Math.round(v * 1e6) / 1e6).replace(".", ",");

/** Protege contra fórmulas em planilhas (=, +, -, @) e escapa ; e aspas. */
function textoCsv(valor: string) {
  const seguro = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
  return /[;"\n\r]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
}

export function exportarCsv(itens: ItemComparador[]): string {
  const linhas = itens.map((i) =>
    [
      textoCsv(i.nome),
      i.tipo,
      textoCsv(i.tratamento),
      numeroCsv(i.preco),
      numeroCsv(i.custo),
      numeroCsv(i.qtd),
      i.tributoAtual,
      numeroCsv(i.aliqAtual * 100),
      numeroCsv(i.ipi * 100),
    ].join(";"),
  );
  // BOM: o Excel em português abre o arquivo com acentos corretos.
  return "\uFEFF" + [CABECALHO.join(";"), ...linhas].join("\r\n") + "\r\n";
}

/** Separa o CSV em linhas e campos, respeitando aspas. */
function lerLinhasCsv(texto: string, separador: string): string[][] {
  const linhas: string[][] = [];
  let campo = "";
  let linha: string[] = [];
  let aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === separador) {
      linha.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = "";
    } else campo += c;
  }
  if (campo !== "" || linha.length) {
    linha.push(campo);
    linhas.push(linha);
  }
  return linhas.filter((l) => l.some((c) => c.trim() !== ""));
}

export interface ResultadoImportacao {
  itens: ItemComparador[];
  erros: string[];
}

/** Tamanho máximo do arquivo aceito na importação. */
export const TAMANHO_MAXIMO_CSV = 200 * 1024;

export function importarCsv(texto: string, data: RFData): ResultadoImportacao {
  const erros: string[] = [];
  const limpo = texto.replace(/^\uFEFF/, "");
  const primeira = limpo.split(/\r?\n/, 1)[0] ?? "";
  const separador = primeira.includes(";") ? ";" : ",";
  const linhas = lerLinhasCsv(limpo, separador);
  if (!linhas.length) return { itens: [], erros: ["O arquivo está vazio."] };

  const colunas = linhas[0].map((c) => SINONIMOS[normalizar(c)] ?? null);
  const indice = (coluna: Coluna) => colunas.indexOf(coluna);
  if (indice("nome") < 0 || indice("preco") < 0)
    return {
      itens: [],
      erros: ['O cabeçalho precisa ter ao menos as colunas "nome" e "preco".'],
    };

  const tratamentos = new Map(data.treatments.map((t) => [normalizar(t.name), t.name]));
  const padrao = data.treatments[0]?.name ?? "Padrão (sem redução)";
  const itens: ItemComparador[] = [];

  linhas.slice(1).forEach((campos, i) => {
    const numeroLinha = i + 2;
    const valor = (coluna: Coluna) => {
      const j = indice(coluna);
      return j >= 0 ? (campos[j] ?? "").trim() : "";
    };
    const problemas: string[] = [];
    const numeroOu = (coluna: Coluna, rotulo: string, reserva: number) => {
      const bruto = valor(coluna);
      if (bruto === "") return reserva;
      const lido = lerNumero(bruto);
      if (lido === null || lido < 0) {
        problemas.push(`${rotulo} inválido`);
        return reserva;
      }
      return lido;
    };

    const nome = valor("nome").replace(/^'(?=[=+\-@])/, "");
    const tipoBruto = normalizar(valor("tipo"));
    const tipo: ItemComparador["tipo"] = tipoBruto.startsWith("serv") ? "Serviço" : "Produto";
    const tratamentoBruto = valor("tratamento");
    const tratamento = tratamentoBruto ? tratamentos.get(normalizar(tratamentoBruto)) : padrao;
    if (!tratamento) problemas.push(`tratamento "${tratamentoBruto}" não existe`);
    const tributoBruto = normalizar(valor("tributo_atual"));
    const tributoAtual: ItemComparador["tributoAtual"] =
      tributoBruto === "icms" ? "ICMS" : tributoBruto === "iss" ? "ISS" : "Nenhum";
    if (tributoBruto && !["icms", "iss", "nenhum"].includes(tributoBruto))
      problemas.push("tributo atual deve ser ICMS, ISS ou Nenhum");

    const preco = numeroOu("preco", "preço", -1);
    if (valor("preco") === "") problemas.push("preço vazio");
    const candidato = {
      id: novoId(),
      nome,
      tipo,
      tratamento: tratamento ?? padrao,
      preco,
      custo: numeroOu("custo", "custo", 0),
      qtd: numeroOu("quantidade", "quantidade", 1),
      tributoAtual,
      aliqAtual: numeroOu("aliquota_atual_pct", "alíquota atual", 0) / 100,
      ipi: numeroOu("ipi_pct", "IPI", 0) / 100,
    };
    if (!nome) problemas.push("nome vazio");
    const lido = itemSchema.safeParse(candidato);
    if (!lido.success && !problemas.length) problemas.push("valores fora do permitido");
    if (problemas.length || !lido.success) {
      erros.push(`Linha ${numeroLinha}: ${[...new Set(problemas)].join(", ")}.`);
      return;
    }
    itens.push(lido.data);
  });

  if (itens.length > MAX_ITENS) {
    erros.push(`Só os ${MAX_ITENS} primeiros itens válidos foram mantidos.`);
    itens.length = MAX_ITENS;
  }
  return { itens, erros };
}
