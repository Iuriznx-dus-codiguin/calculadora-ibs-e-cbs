export const brl = (value: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
export const percent = (value: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
export const educationalNotice =
  "Estimativa educativa baseada na legislação e nas decisões até 09/12/2026. Não substitui a orientação de um contador.";
