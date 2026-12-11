import { createFileRoute } from "@tanstack/react-router";
import { Atualizacoes } from "@/components/reforma/atualizacoes/atualizacoes";
export const Route = createFileRoute("/atualizacoes")({
  head: () => ({
    meta: [
      { title: "Atualizações | Reforma Fácil — IBS e CBS" },
      {
        name: "description",
        content: "Histórico de versões dos parâmetros da Calculadora Reforma Fácil.",
      },
      { property: "og:title", content: "Atualizações | Reforma Fácil — IBS e CBS" },
      {
        property: "og:description",
        content: "Histórico de versões dos parâmetros da Calculadora Reforma Fácil.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return <Atualizacoes />;
}
