import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/reforma/comum/placeholder-page";
export const Route = createFileRoute("/parametros")({
  head: () => ({
    meta: [
      { title: "Parâmetros | Reforma Fácil — IBS e CBS" },
      { name: "description", content: "Parâmetros de referência da Calculadora Reforma Fácil." },
      { property: "og:title", content: "Parâmetros | Reforma Fácil — IBS e CBS" },
      {
        property: "og:description",
        content: "Parâmetros de referência da Calculadora Reforma Fácil.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return <PlaceholderPage title="Parâmetros" />;
}
