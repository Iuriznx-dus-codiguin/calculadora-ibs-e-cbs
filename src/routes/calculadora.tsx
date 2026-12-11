import { createFileRoute } from "@tanstack/react-router";
import { Calculator } from "@/components/reforma/calculadora/calculator";
export const Route = createFileRoute("/calculadora")({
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
  return <Calculator />;
}
