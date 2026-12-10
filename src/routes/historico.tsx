import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/reforma/comum/placeholder-page";
export const Route = createFileRoute("/historico")({
  head: () => ({
    meta: [
      { title: "Histórico | Reforma Fácil — IBS e CBS" },
      { name: "description", content: "Histórico do kit Calculadora Reforma Fácil." },
      { property: "og:title", content: "Histórico | Reforma Fácil — IBS e CBS" },
      { property: "og:description", content: "Histórico do kit Calculadora Reforma Fácil." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return <PlaceholderPage title="Histórico" />;
}
