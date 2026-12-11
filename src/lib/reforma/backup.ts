/**
 * Backup em JSON de tudo o que o app guarda no navegador (menos o acesso). O arquivo é gerado e
 * lido no próprio navegador: nada é enviado pela rede. Cada parte é validada com o esquema da sua
 * store; uma parte inválida é ignorada sem impedir as outras.
 */
import { z } from "zod";
import { historicoStore } from "./historico";
import { checklistStore } from "./modulos/checklist";
import { comparadorStore } from "./modulos/comparador";
import { planejamentoStore } from "./modulos/planejamento";
import { splitStore } from "./modulos/split";
import { avisarGravacao, storageErrorMessage, type Store } from "./storage";
import { ajustesStore, calculadoraStore } from "./stores";

export const APP_BACKUP = "reforma-facil";
export const FORMATO_BACKUP = 1;
export const TAMANHO_MAXIMO_BACKUP = 2 * 1024 * 1024;

const STORES = {
  calculadora: calculadoraStore,
  ajustes: ajustesStore,
  historico: historicoStore,
  split: splitStore,
  planejamento: planejamentoStore,
  comparador: comparadorStore,
  checklist: checklistStore,
} as const;
export type SecaoBackup = keyof typeof STORES;
export const SECOES_BACKUP = Object.keys(STORES) as SecaoBackup[];

export const ROTULO_SECAO: Record<SecaoBackup, string> = {
  calculadora: "Calculadora",
  ajustes: "Cenário e parâmetros",
  historico: "Histórico",
  split: "Split payment",
  planejamento: "Planejamento",
  comparador: "Comparador",
  checklist: "Checklist",
};

const ehSecao = (chave: string): chave is SecaoBackup => chave in STORES;

/** Lê o que existe salvo e monta o arquivo. Partes nunca usadas ou ilegíveis ficam de fora. */
export function montarBackup(versaoParametros: string, agora = new Date()) {
  const dados: Partial<Record<SecaoBackup, unknown>> = {};
  for (const secao of SECOES_BACKUP) {
    const lido = (STORES[secao] as Store<unknown>).read();
    if (lido.ok && lido.value !== null) dados[secao] = lido.value;
  }
  const backup = {
    app: APP_BACKUP,
    formato: FORMATO_BACKUP,
    exportadoEm: agora.toISOString(),
    versaoParametros,
    dados,
  };
  return { conteudo: JSON.stringify(backup, null, 2), secoes: Object.keys(dados) as SecaoBackup[] };
}

export const nomeArquivoBackup = (agora = new Date()) =>
  `reforma-facil-backup-${agora.toISOString().slice(0, 10)}.json`;

const envelopeSchema = z.object({
  app: z.literal(APP_BACKUP),
  formato: z.number().int().min(1),
  exportadoEm: z.iso.datetime().optional().catch(undefined),
  dados: z.record(z.string(), z.unknown()),
});

export interface SecaoLida {
  secao: SecaoBackup;
  valor: unknown;
  resumo: string;
}

export type LeituraBackup =
  | {
      ok: true;
      exportadoEm: Date | null;
      secoes: SecaoLida[];
      ignoradas: { chave: string; motivo: string }[];
    }
  | { ok: false; erro: string };

function resumo(secao: SecaoBackup, valor: unknown): string {
  const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
  switch (secao) {
    case "historico":
      return contar(
        historicoStore.schema.parse(valor).simulacoes.length,
        "simulação",
        "simulações",
      );
    case "comparador":
      return contar(comparadorStore.schema.parse(valor).itens.length, "item", "itens");
    case "checklist":
      return contar(
        Object.keys(checklistStore.schema.parse(valor).itens).length,
        "ação preenchida",
        "ações preenchidas",
      );
    default:
      return "dados salvos";
  }
}

/** Valida o texto de um arquivo de backup sem gravar nada. */
export function lerBackup(texto: string): LeituraBackup {
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto.replace(/^\uFEFF/, ""));
  } catch {
    return { ok: false, erro: "O arquivo não é um JSON válido." };
  }
  const envelope = envelopeSchema.safeParse(bruto);
  if (!envelope.success)
    return { ok: false, erro: "Este arquivo não é um backup da Calculadora Reforma Fácil." };
  if (envelope.data.formato > FORMATO_BACKUP)
    return {
      ok: false,
      erro: "Este backup foi feito por uma versão mais nova do app. Recarregue a página e tente de novo.",
    };

  const secoes: SecaoLida[] = [];
  const ignoradas: { chave: string; motivo: string }[] = [];
  for (const [chave, valor] of Object.entries(envelope.data.dados)) {
    if (chave === "acesso") {
      ignoradas.push({ chave, motivo: "o acesso não é importado; digite o código de novo" });
      continue;
    }
    if (!ehSecao(chave)) {
      ignoradas.push({ chave, motivo: "parte desconhecida" });
      continue;
    }
    const lido = (STORES[chave] as Store<unknown>).schema.safeParse(valor);
    if (!lido.success) {
      ignoradas.push({ chave: ROTULO_SECAO[chave], motivo: "formato inválido" });
      continue;
    }
    secoes.push({ secao: chave, valor: lido.data, resumo: resumo(chave, lido.data) });
  }
  secoes.sort((a, b) => SECOES_BACKUP.indexOf(a.secao) - SECOES_BACKUP.indexOf(b.secao));
  return {
    ok: true,
    exportadoEm: envelope.data.exportadoEm ? new Date(envelope.data.exportadoEm) : null,
    secoes,
    ignoradas,
  };
}

/** Grava as partes lidas, substituindo as deste navegador, e avisa as telas abertas. */
export function aplicarBackup(secoes: SecaoLida[]) {
  const gravadas: SecaoBackup[] = [];
  const falhas: { secao: SecaoBackup; erro: string }[] = [];
  for (const { secao, valor } of secoes) {
    const store = STORES[secao] as Store<unknown>;
    const resultado = store.write(valor);
    if (resultado.ok) {
      gravadas.push(secao);
      avisarGravacao(store.key);
    } else falhas.push({ secao, erro: storageErrorMessage(resultado.error.kind) });
  }
  return { gravadas, falhas };
}
