import { createFileRoute } from "@tanstack/react-router";
import { Historico } from "@/components/reforma/historico/historico";
export const Route = createFileRoute("/historico")({
  head: () => ({
    meta: [
      { title: "Histórico | Reforma Fácil — IBS e CBS" },
      {
        name: "description",
        content: "Simulações salvas no seu navegador: abra, compare, baixe em PDF e faça backup.",
      },
      { property: "og:title", content: "Histórico | Reforma Fácil — IBS e CBS" },
      {
        property: "og:description",
        content: "Simulações salvas no seu navegador: abra, compare, baixe em PDF e faça backup.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return <Historico />;
}
