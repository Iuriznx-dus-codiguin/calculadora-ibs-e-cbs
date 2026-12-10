import { createFileRoute } from "@tanstack/react-router";
import { LinhaDoTempo } from "@/components/reforma/linha-do-tempo/linha-do-tempo";
export const Route = createFileRoute("/linha-do-tempo")({
  head: () => ({
    meta: [
      { title: "Linha do tempo | Reforma Fácil — IBS e CBS" },
      {
        name: "description",
        content: "O que muda em cada ano da transição para IBS e CBS, de 2026 a 2033.",
      },
      { property: "og:title", content: "Linha do tempo | Reforma Fácil — IBS e CBS" },
      {
        property: "og:description",
        content: "O que muda em cada ano da transição para IBS e CBS, de 2026 a 2033.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return <LinhaDoTempo />;
}
