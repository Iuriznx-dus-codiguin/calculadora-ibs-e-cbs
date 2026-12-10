import { createFileRoute } from "@tanstack/react-router";
import { Modules } from "@/components/reforma/modulos/modules";
export const Route = createFileRoute("/modulos")({
  head: () => ({
    meta: [
      { title: "Módulos | Reforma Fácil — IBS e CBS" },
      {
        name: "description",
        content: "Módulos do kit Reforma Fácil conforme seu código de acesso.",
      },
      { property: "og:title", content: "Módulos | Reforma Fácil — IBS e CBS" },
      {
        property: "og:description",
        content: "Módulos do kit Reforma Fácil conforme seu código de acesso.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return <Modules />;
}
