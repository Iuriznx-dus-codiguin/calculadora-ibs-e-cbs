export type ProductId = "core" | "lifetime" | "split" | "planejamento" | "combo_pro";
export type ModuleId = "split" | "planejamento" | "classificacao" | "checklist" | "comparador";

// Preencha nome, preço (em reais) e link de checkout de cada produto.
export const products: Record<ProductId, { nome: string; preco: number | null; checkout: string }> =
  {
    core: { nome: "Calculadora e parâmetros", preco: null, checkout: "" },
    lifetime: { nome: "Acesso vitalício", preco: null, checkout: "" },
    split: { nome: "Split payment", preco: null, checkout: "" },
    planejamento: { nome: "Planejamento tributário", preco: null, checkout: "" },
    combo_pro: { nome: "Combo Pro", preco: null, checkout: "" },
  };
// Preencha com o endereço da landing page do kit.
export const kitUrl = "";
export const APP_VERSION = 1.1;
export function canUseCore(ids: ProductId[]) {
  return ids.includes("core") || ids.includes("lifetime");
}
export function canUseModule(ids: ProductId[], module: ModuleId) {
  return module === "split" || module === "planejamento"
    ? ids.includes(module)
    : ids.includes("combo_pro");
}
