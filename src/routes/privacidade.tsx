import { createFileRoute } from "@tanstack/react-router";
import { useAccess } from "@/components/reforma/acesso/access-provider";
import { Privacidade } from "@/components/reforma/privacidade/privacidade";

const DESCRICAO =
  "A Calculadora Reforma Fácil não coleta dados pessoais: tudo fica no seu navegador.";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: "Privacidade | Reforma Fácil — IBS e CBS" },
      { name: "description", content: DESCRICAO },
      { property: "og:title", content: "Privacidade | Reforma Fácil — IBS e CBS" },
      { property: "og:description", content: DESCRICAO },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  const { products } = useAccess();
  return <Privacidade comAcesso={products.length > 0} />;
}
