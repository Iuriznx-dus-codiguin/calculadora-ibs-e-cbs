import { createFileRoute } from "@tanstack/react-router";
import { Calculator } from "@/components/reforma/calculadora/calculator";

/** `?ajustes=1` abre os Ajustes avançados (usado por "Usar este tratamento na Calculadora"). */
interface BuscaCalculadora {
  ajustes?: 1;
}

export const Route = createFileRoute("/calculadora")({
  validateSearch: (busca: Record<string, unknown>): BuscaCalculadora =>
    busca["ajustes"] === 1 || busca["ajustes"] === "1" ? { ajustes: 1 } : {},
  head: () => ({
    meta: [
      { title: "Calculadora | Reforma Fácil — IBS e CBS" },
      {
        name: "description",
        content: "Compare os impostos atuais com a transição para IBS e CBS até 2033.",
      },
      { property: "og:title", content: "Calculadora | Reforma Fácil — IBS e CBS" },
      {
        property: "og:description",
        content: "Compare os impostos atuais com a transição para IBS e CBS até 2033.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  const { ajustes } = Route.useSearch();
  return <Calculator abrirAjustes={ajustes === 1} />;
}
