import { createFileRoute, notFound } from "@tanstack/react-router";
import { ModuloPagina } from "@/components/reforma/modulos/modulo-pagina";
import { ehModulo, modulos } from "@/config/products";

// "modulos_" deixa /modulos/<id> fora do layout de /modulos (a grade continua uma página própria).
export const Route = createFileRoute("/modulos_/$modulo")({
  beforeLoad: ({ params }) => {
    if (!ehModulo(params.modulo)) throw notFound();
  },
  head: ({ params }) => {
    const modulo = modulos.find((m) => m.id === params.modulo);
    const titulo = `${modulo?.nome ?? "Módulo"} | Reforma Fácil — IBS e CBS`;
    return {
      meta: [
        { title: titulo },
        { name: "description", content: modulo?.promessa ?? "Módulo do kit Reforma Fácil." },
        { property: "og:title", content: titulo },
        { property: "og:description", content: modulo?.promessa ?? "Módulo do kit Reforma Fácil." },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: Page,
});

function Page() {
  const { modulo } = Route.useParams();
  return ehModulo(modulo) ? <ModuloPagina id={modulo} /> : null;
}
