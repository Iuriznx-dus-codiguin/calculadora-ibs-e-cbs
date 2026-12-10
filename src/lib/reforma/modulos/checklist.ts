/**
 * Checklist de preparação: as 54 ações do checklist.json (somente leitura) e o progresso do
 * usuário salvo no navegador (zod).
 */
import { z } from "zod";
import checklistJson from "../checklist.json";
import { defineStore } from "../storage";

export interface AcaoChecklist {
  id: number;
  area: number;
  action: string;
  why: string;
  when: string;
}

export const CHECKLIST = checklistJson as {
  areas: string[];
  status: string[];
  when: string[];
  items: AcaoChecklist[];
};

export const STATUS_CHECKLIST = [
  "Não iniciado",
  "Em andamento",
  "Concluído",
  "Não se aplica",
] as const;
export type StatusChecklist = (typeof STATUS_CHECKLIST)[number];

export const progressoSchema = z.object({
  status: z.enum(STATUS_CHECKLIST).catch("Não iniciado"),
  responsavel: z.string().max(80).catch(""),
  notas: z.string().max(2000).catch(""),
});
export type ProgressoAcao = z.infer<typeof progressoSchema>;

export const PROGRESSO_VAZIO: ProgressoAcao = {
  status: "Não iniciado",
  responsavel: "",
  notas: "",
};

const vazio = (p: ProgressoAcao) => p.status === "Não iniciado" && !p.responsavel && !p.notas;

export const checklistSchema = z.object({
  /** Progresso por id da ação; só ações que existem e foram mexidas. */
  itens: z
    .record(z.string(), z.unknown())
    .catch({})
    .transform((bruto) => {
      const itens: Record<string, ProgressoAcao> = {};
      for (const acao of CHECKLIST.items) {
        const lido = progressoSchema.safeParse(bruto[String(acao.id)]);
        if (lido.success && !vazio(lido.data)) itens[String(acao.id)] = lido.data;
      }
      return itens;
    }),
});
export type EstadoChecklist = z.infer<typeof checklistSchema>;

export const CHECKLIST_PADRAO: EstadoChecklist = { itens: {} };

export const checklistStore = defineStore({
  name: "checklist",
  schema: checklistSchema,
  fallback: () => ({ itens: {} }),
});

export function progressoDe(estado: EstadoChecklist, id: number): ProgressoAcao {
  return estado.itens[String(id)] ?? PROGRESSO_VAZIO;
}

/** Atualiza uma ação; volta a remover a entrada quando ela fica como nova. */
export function comProgresso(
  estado: EstadoChecklist,
  id: number,
  parcial: Partial<ProgressoAcao>,
): EstadoChecklist {
  const atual = { ...progressoDe(estado, id), ...parcial };
  const itens = { ...estado.itens };
  if (vazio(atual)) delete itens[String(id)];
  else itens[String(id)] = atual;
  return { itens };
}

export interface Progresso {
  concluidas: number;
  /** Ações que se aplicam (todas menos "Não se aplica"). */
  aplicaveis: number;
  /** Concluídas ÷ aplicáveis (0 quando nenhuma se aplica). */
  pct: number;
}

function resumo(acoes: AcaoChecklist[], estado: EstadoChecklist): Progresso {
  let concluidas = 0;
  let aplicaveis = 0;
  for (const acao of acoes) {
    const { status } = progressoDe(estado, acao.id);
    if (status === "Não se aplica") continue;
    aplicaveis++;
    if (status === "Concluído") concluidas++;
  }
  return { concluidas, aplicaveis, pct: aplicaveis ? concluidas / aplicaveis : 0 };
}

export function progressoGeral(estado: EstadoChecklist): Progresso {
  return resumo(CHECKLIST.items, estado);
}

export function progressoPorArea(estado: EstadoChecklist) {
  return CHECKLIST.areas.map((nome, area) => ({
    area,
    nome,
    ...resumo(
      CHECKLIST.items.filter((a) => a.area === area),
      estado,
    ),
  }));
}

/**
 * Próximas ações: as pendentes com prazo mais próximo (na ordem dos prazos do checklist), as
 * já em andamento primeiro dentro do mesmo prazo.
 */
export function proximasAcoes(estado: EstadoChecklist, quantidade = 5): AcaoChecklist[] {
  const ordemPrazo = (when: string) => {
    const i = CHECKLIST.when.indexOf(when);
    return i < 0 ? CHECKLIST.when.length : i;
  };
  return CHECKLIST.items
    .filter((a) => {
      const { status } = progressoDe(estado, a.id);
      return status === "Não iniciado" || status === "Em andamento";
    })
    .sort((a, b) => {
      const prazo = ordemPrazo(a.when) - ordemPrazo(b.when);
      if (prazo) return prazo;
      const andamento =
        Number(progressoDe(estado, b.id).status === "Em andamento") -
        Number(progressoDe(estado, a.id).status === "Em andamento");
      return andamento || a.id - b.id;
    })
    .slice(0, quantidade);
}
