import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/reforma/comum/placeholder-page";
export const Route = createFileRoute("/atualizacoes")({
  head: () => ({
    meta: [
      { title: "Atualizações | Reforma Fácil — IBS e CBS" },
      { name: "description", content: "Atualizações do kit Reforma Fácil — IBS e CBS." },
      { property: "og:title", content: "Atualizações | Reforma Fácil — IBS e CBS" },
      { property: "og:description", content: "Atualizações do kit Reforma Fácil — IBS e CBS." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return <PlaceholderPage title="Atualizações" />;
}
