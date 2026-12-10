import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/reforma/comum/placeholder-page";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Início | Calculadora Reforma Fácil — IBS e CBS" },
      {
        name: "description",
        content: "Acesse a Calculadora Reforma Fácil e seu kit de simulação da reforma tributária.",
      },
      { property: "og:title", content: "Início | Reforma Fácil — IBS e CBS" },
      { property: "og:description", content: "Seu acesso ao kit da reforma tributária." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});
function Index() {
  return <PlaceholderPage title="Início" />;
}
