/**
 * Produtos à venda e o que cada um libera.
 *
 * PREENCHA:
 * - `preco`: em reais (número). `null` esconde o preço na tela.
 * - `checkout`: link completo da página de pagamento (https://…). Vazio desativa o botão de compra.
 * - `promessa`: uma frase curta com o benefício; aparece no cartão e na tela bloqueada.
 * - `kitUrl`: landing page do kit, usada em "Conheça o kit" na tela de acesso.
 */
export type ProductId = "core" | "lifetime" | "split" | "planejamento" | "combo_pro";
export type ModuleId = "split" | "planejamento" | "classificacao" | "checklist" | "comparador";

export interface Produto {
  nome: string;
  preco: number | null;
  promessa: string;
  checkout: string;
}

export const products: Record<ProductId, Produto> = {
  core: {
    nome: "Calculadora Reforma Fácil",
    preco: 47,
    promessa: "Compare a carga de hoje com cada ano da reforma, de 2026 a 2033.",
    checkout: "", // PREENCHA
  },
  lifetime: {
    nome: "Acesso Vitalício",
    preco: null, // PREENCHA
    promessa: "Receba todas as atualizações de parâmetros, sem comprar de novo.",
    checkout: "", // PREENCHA
  },
  split: {
    nome: "Split payment",
    preco: 26,
    promessa: "Descubra quanto do seu caixa fica retido no split payment e quanto isso custa.",
    checkout: "", // PREENCHA
  },
  planejamento: {
    nome: "Planejamento tributário",
    preco: 12,
    promessa: "Compare Simples, Presumido, Real e MEI e veja o regime de menor carga.",
    checkout: "", // PREENCHA
  },
  combo_pro: {
    nome: "Combo PRO",
    preco: 37,
    promessa: "Classificação, Comparador e Checklist para preparar a empresa item a item.",
    checkout: "", // PREENCHA
  },
};

export interface Modulo {
  id: ModuleId;
  nome: string;
  /** Produto que libera o módulo. */
  produto: Exclude<ProductId, "core" | "lifetime">;
  promessa: string;
}

export const modulos: Modulo[] = [
  {
    id: "split",
    nome: "Split payment",
    produto: "split",
    promessa:
      "Simule a retenção do IBS e da CBS no recebimento, por meio de pagamento, e o custo de capital de giro em cada modelo.",
  },
  {
    id: "planejamento",
    nome: "Planejamento tributário",
    produto: "planejamento",
    promessa:
      "Compare Simples (DAS e regime regular), Presumido, Real e MEI no seu caso, com o selo de menor carga e o Fator R.",
  },
  {
    id: "classificacao",
    nome: "Classificação",
    produto: "combo_pro",
    promessa:
      "Encontre o tratamento do seu produto ou serviço nos 26 grupos da LC 214/2025, com base legal e o que provar.",
  },
  {
    id: "comparador",
    nome: "Comparador",
    produto: "combo_pro",
    promessa:
      "Compare até 40 produtos e serviços antes e depois da reforma, com ranking dos maiores aumentos e reduções.",
  },
  {
    id: "checklist",
    nome: "Checklist",
    produto: "combo_pro",
    promessa:
      "54 ações em 9 áreas para preparar a empresa, com status, responsável e próximas ações.",
  },
];

/** Preencha com o endereço da landing page do kit. */
export const kitUrl = "";

export const ehModulo = (id: string): id is ModuleId => modulos.some((m) => m.id === id);

export function canUseCore(ids: readonly ProductId[]) {
  return ids.includes("core") || ids.includes("lifetime");
}

export function canUseModule(ids: readonly ProductId[], module: ModuleId) {
  const modulo = modulos.find((m) => m.id === module);
  return modulo ? ids.includes(modulo.produto) : false;
}

export function moduloPorId(id: ModuleId): Modulo {
  const modulo = modulos.find((m) => m.id === id);
  if (!modulo) throw new Error(`Módulo desconhecido: ${id}`);
  return modulo;
}

/** Texto de preço do produto que libera o módulo: "R$ 26" ou "Combo PRO, R$ 37". */
export function precoDoModulo(id: ModuleId): string | null {
  const modulo = moduloPorId(id);
  const produto = products[modulo.produto];
  if (produto.preco === null) return null;
  const valor = formatarPreco(produto.preco);
  return modulo.produto === "combo_pro" ? `${produto.nome}, ${valor}` : valor;
}

export function formatarPreco(preco: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: Number.isInteger(preco) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(preco);
}

/** Aceita só links https (evita javascript: e afins vindos de configuração errada). */
export function linkSeguro(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}
