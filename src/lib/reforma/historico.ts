/**
 * Histórico de simulações (até 50), salvo só no navegador. Cada simulação guarda as entradas da
 * ferramenta, os ajustes (cenário e premissas) e a versão de parâmetros usada. Os resultados não
 * são guardados: são sempre recalculados pelo motor.
 */
import { z } from "zod";
import { versoes as versoesPublicadas, type VersaoParametros } from "@/data/versoes";
import { ajustesSchema, type Ajustes } from "./ajustes";
import { brlCompacto } from "./format";
import { comparadorSchema, comparadorStore, type EstadoComparador } from "./modulos/comparador";
import {
  planejamentoSchema,
  planejamentoStore,
  type EstadoPlanejamento,
} from "./modulos/planejamento";
import { splitSchema, splitStore, type EstadoSplit } from "./modulos/split";
import { estadoCalculadoraSchema, type EstadoCalculadora } from "./simulacao";
import { avisarGravacao, defineStore, storageErrorMessage } from "./storage";
import { ajustesStore, calculadoraStore } from "./stores";
import { compararVersoes } from "./versao";

export const MAX_SIMULACOES = 50;
export const MAX_NOME_SIMULACAO = 80;

export const TIPOS_SIMULACAO = ["calculadora", "split", "planejamento", "comparador"] as const;
export type TipoSimulacao = (typeof TIPOS_SIMULACAO)[number];

export const NOME_DO_TIPO: Record<TipoSimulacao, string> = {
  calculadora: "Calculadora",
  split: "Split payment",
  planejamento: "Planejamento",
  comparador: "Comparador",
};

const nomeSchema = z.string().trim().min(1).max(MAX_NOME_SIMULACAO);
const dataSchema = z.iso.datetime();

const base = {
  id: z.string().min(1).max(64),
  nome: nomeSchema,
  criadaEm: dataSchema,
  /** Versão de parâmetros vigente quando a simulação foi salva ("1.1"). */
  versao: z.string().regex(/^\d+\.\d+$/),
  ajustes: ajustesSchema,
};

export const simulacaoSchema = z.discriminatedUnion("tipo", [
  z.object({ ...base, tipo: z.literal("calculadora"), dados: estadoCalculadoraSchema }),
  z.object({ ...base, tipo: z.literal("split"), dados: splitSchema }),
  z.object({ ...base, tipo: z.literal("planejamento"), dados: planejamentoSchema }),
  z.object({ ...base, tipo: z.literal("comparador"), dados: comparadorSchema }),
]);
export type Simulacao = z.infer<typeof simulacaoSchema>;

export type DadosDoTipo = {
  calculadora: EstadoCalculadora;
  split: EstadoSplit;
  planejamento: EstadoPlanejamento;
  comparador: EstadoComparador;
};

/** Tipo e dados de uma simulação, com o vínculo entre os dois preservado. */
export type DadosDeSimulacao = {
  [K in TipoSimulacao]: { tipo: K; dados: DadosDoTipo[K] };
}[TipoSimulacao];

/** Lista salva: uma simulação danificada é descartada sem perder as outras. */
export const historicoSchema = z.object({
  simulacoes: z
    .array(z.unknown())
    .catch([])
    .transform((lista) => {
      const vistas = new Set<string>();
      return lista
        .flatMap((bruto) => {
          const lido = simulacaoSchema.safeParse(bruto);
          if (!lido.success || vistas.has(lido.data.id)) return [];
          vistas.add(lido.data.id);
          return [lido.data];
        })
        .slice(0, MAX_SIMULACOES);
    }),
});
export type Historico = z.infer<typeof historicoSchema>;

export const historicoStore = defineStore({
  name: "historico",
  schema: historicoSchema,
  fallback: (): Historico => ({ simulacoes: [] }),
});

export type AlteracaoHistorico =
  { ok: true; historico: Historico } | { ok: false; mensagem: string };

export const MENSAGEM_HISTORICO_CHEIO = `O histórico já tem ${MAX_SIMULACOES} simulações. Exclua alguma no Histórico para salvar outra.`;

/**
 * Lê o histórico salvo, aplica a mudança e grava, avisando as telas abertas. Um histórico
 * danificado não é sobrescrito daqui: a tela Histórico oferece recomeçar.
 */
export function alterarHistorico(
  mudanca: (h: Historico) => Historico | null,
  seRecusada = MENSAGEM_HISTORICO_CHEIO,
): AlteracaoHistorico {
  const lido = historicoStore.read();
  if (!lido.ok)
    return {
      ok: false,
      mensagem:
        lido.error.kind === "indisponivel"
          ? storageErrorMessage(lido.error.kind)
          : "O histórico salvo neste navegador está danificado. Abra o Histórico para recomeçá-lo.",
    };
  const novo = mudanca(lido.value ?? historicoStore.fallback());
  if (!novo) return { ok: false, mensagem: seRecusada };
  const gravado = historicoStore.write(novo);
  if (!gravado.ok) return { ok: false, mensagem: storageErrorMessage(gravado.error.kind) };
  avisarGravacao(historicoStore.key);
  return { ok: true, historico: novo };
}

/** Nome inicial sugerido ao salvar (a pessoa pode trocar). */
export function nomeSugerido(simulacao: DadosDeSimulacao): string {
  const nome = (() => {
    switch (simulacao.tipo) {
      case "calculadora":
        return `${simulacao.dados.entrada.regime} · ${simulacao.dados.entrada.setor}`;
      case "split":
        return `Split payment · ${brlCompacto(simulacao.dados.R)} por mês · ${simulacao.dados.ano}`;
      case "planejamento":
        return `Planejamento · ${simulacao.dados.setor} · ${simulacao.dados.ano}`;
      case "comparador": {
        const n = simulacao.dados.itens.length;
        return `Comparador · ${n} ${n === 1 ? "item" : "itens"} · ${simulacao.dados.config.ano}`;
      }
    }
  })();
  return nome.replace(/\s+/g, " ").slice(0, MAX_NOME_SIMULACAO).trim();
}

export function novoIdSimulacao(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export const historicoCheio = (h: Historico) => h.simulacoes.length >= MAX_SIMULACOES;

export function criarSimulacao<T extends TipoSimulacao>(
  tipo: T,
  dados: DadosDoTipo[T],
  opcoes: { nome: string; ajustes: Ajustes; versao: string; agora?: Date; id?: string },
): Simulacao {
  return simulacaoSchema.parse({
    id: opcoes.id ?? novoIdSimulacao(),
    tipo,
    nome: opcoes.nome.trim().slice(0, MAX_NOME_SIMULACAO) || NOME_DO_TIPO[tipo],
    criadaEm: (opcoes.agora ?? new Date()).toISOString(),
    versao: opcoes.versao,
    ajustes: opcoes.ajustes,
    dados: structuredClone(dados),
  });
}

/** Põe a simulação no topo. Com o histórico cheio, devolve null (nada é apagado sozinho). */
export function adicionar(h: Historico, simulacao: Simulacao): Historico | null {
  if (historicoCheio(h)) return null;
  return { simulacoes: [simulacao, ...h.simulacoes.filter((s) => s.id !== simulacao.id)] };
}

/** Cópia logo acima da original, com novo id, "Cópia de …" e a data de agora. */
export function duplicar(h: Historico, id: string, agora = new Date()): Historico | null {
  const i = h.simulacoes.findIndex((s) => s.id === id);
  const original = h.simulacoes[i];
  if (!original || historicoCheio(h)) return null;
  const copia = simulacaoSchema.parse({
    ...structuredClone(original),
    id: novoIdSimulacao(),
    nome: `Cópia de ${original.nome}`.slice(0, MAX_NOME_SIMULACAO),
    criadaEm: agora.toISOString(),
  });
  const simulacoes = [...h.simulacoes];
  simulacoes.splice(i, 0, copia);
  return { simulacoes };
}

/** Nome vazio ou só com espaços não é aceito (devolve null). */
export function renomear(h: Historico, id: string, nome: string): Historico | null {
  const lido = nomeSchema.safeParse(nome);
  if (!lido.success) return null;
  return { simulacoes: h.simulacoes.map((s) => (s.id === id ? { ...s, nome: lido.data } : s)) };
}

export function excluir(h: Historico, id: string): Historico {
  return { simulacoes: h.simulacoes.filter((s) => s.id !== id) };
}

/** Duas simulações só se comparam lado a lado se forem do mesmo tipo. */
export const podemSerComparadas = (a: Simulacao, b: Simulacao) =>
  a.id !== b.id && a.tipo === b.tipo;

/**
 * Versão de parâmetros para recalcular uma simulação salva: a dela, quando ainda publicada e
 * incluída no acesso atual; senão, a do acesso. Uma simulação importada de um código mais novo
 * não libera parâmetros que o código deste navegador não inclui.
 */
export function versaoDoRecalculo(
  salva: string,
  doAcesso: VersaoParametros,
  lista: VersaoParametros[] = versoesPublicadas,
): VersaoParametros {
  const publicada = lista.find((v) => v.versao === salva);
  return publicada && compararVersoes(publicada.versao, doAcesso.versao) <= 0
    ? publicada
    : doAcesso;
}

/**
 * Leva a simulação de volta à ferramenta: grava as entradas na store da ferramenta e os ajustes
 * (cenário e parâmetros) na store de ajustes, substituindo os atuais, e avisa as telas abertas.
 */
export function abrirNaFerramenta(
  simulacao: Simulacao,
): { ok: true } | { ok: false; mensagem: string } {
  const ferramenta = (() => {
    switch (simulacao.tipo) {
      case "calculadora":
        return { key: calculadoraStore.key, r: calculadoraStore.write(simulacao.dados) };
      case "split":
        return { key: splitStore.key, r: splitStore.write(simulacao.dados) };
      case "planejamento":
        return { key: planejamentoStore.key, r: planejamentoStore.write(simulacao.dados) };
      case "comparador":
        return { key: comparadorStore.key, r: comparadorStore.write(simulacao.dados) };
    }
  })();
  if (!ferramenta.r.ok)
    return { ok: false, mensagem: storageErrorMessage(ferramenta.r.error.kind) };
  avisarGravacao(ferramenta.key);
  const ajustes = ajustesStore.write(simulacao.ajustes);
  if (!ajustes.ok) return { ok: false, mensagem: storageErrorMessage(ajustes.error.kind) };
  avisarGravacao(ajustesStore.key);
  return { ok: true };
}
