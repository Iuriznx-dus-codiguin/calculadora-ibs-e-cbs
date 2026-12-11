import { createFileRoute } from "@tanstack/react-router";
import { Parametros } from "@/components/reforma/parametros/parametros";
export const Route = createFileRoute("/parametros")({
  head: () => ({
    meta: [
      { title: "Parâmetros | Reforma Fácil — IBS e CBS" },
      {
        name: "description",
        content: "Cenário das alíquotas, premissas federais e fontes da Calculadora Reforma Fácil.",
      },
      { property: "og:title", content: "Parâmetros | Reforma Fácil — IBS e CBS" },
      {
        property: "og:description",
        content: "Cenário das alíquotas, premissas federais e fontes da Calculadora Reforma Fácil.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return <Parametros />;
}
