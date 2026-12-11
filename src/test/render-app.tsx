/* eslint-disable react-refresh/only-export-components -- utilitário de teste, sem fast refresh. */
/**
 * Renderiza telas do app num roteador de memória, com os mesmos providers e o mesmo portão de
 * acesso da raiz real (__root.tsx). A raiz real não é usada porque desenha <html> e as folhas de
 * estilo, que o jsdom não carrega.
 */
import { render } from "@testing-library/react";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { AccessProvider } from "@/components/reforma/acesso/access-provider";
import { Calculator } from "@/components/reforma/calculadora/calculator";
import { Historico } from "@/components/reforma/historico/historico";
import { Inicio } from "@/components/reforma/inicio/inicio";
import { ModuloPagina } from "@/components/reforma/modulos/modulo-pagina";
import { AjustesProvider } from "@/components/reforma/parametros/ajustes-provider";
import { Privacidade } from "@/components/reforma/privacidade/privacidade";
import { AppShell } from "@/components/reforma/shell/app-shell";
import { ehModulo } from "@/config/products";
import { acessoStore } from "@/lib/reforma/stores";

/** Hashes dos códigos de demonstração (os códigos em texto estão só no LEIAME). */
export const HASH_DEMO = {
  core: "23b9f088fc44c5560902f9e581b041b0cfed2052bc606ef58a86c460af23ac3e",
  split: "866c588ef6004a57374eb19224ed4c8eb124dd0ad5c324510380d97c947f1e0d",
  pro: "dccbc9ae87aff72be5ee5118f2f756aeaf3fcc86b8bfa44f2dc387f737263a90",
} as const;

export function ativarAcesso(...hashes: string[]) {
  acessoStore.write({ hashes });
}

export function renderApp(caminho: string) {
  const raiz = createRootRoute({
    component: () => (
      <AccessProvider>
        <AjustesProvider>
          <AppShell>
            <Outlet />
          </AppShell>
        </AjustesProvider>
      </AccessProvider>
    ),
  });
  const rota = (path: string, component: () => React.ReactNode) =>
    createRoute({ getParentRoute: () => raiz, path, component });
  const modulo = createRoute({
    getParentRoute: () => raiz,
    path: "/modulos/$modulo",
    component: function Modulo() {
      const { modulo: id } = modulo.useParams();
      return ehModulo(id) ? <ModuloPagina id={id} /> : null;
    },
  });
  const arvore = raiz.addChildren([
    rota("/", () => <Inicio />),
    rota("/calculadora", () => <Calculator />),
    rota("/historico", () => <Historico />),
    rota("/privacidade", () => <Privacidade comAcesso={false} />),
    rota("/modulos", () => <p>Módulos</p>),
    modulo,
  ]);
  const router = createRouter({
    routeTree: arvore,
    history: createMemoryHistory({ initialEntries: [caminho] }),
  });
  return { router, ...render(<RouterProvider router={router as never} />) };
}
