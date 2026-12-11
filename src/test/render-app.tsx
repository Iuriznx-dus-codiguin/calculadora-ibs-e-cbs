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
import { accessCodes } from "@/config/access";
import { ehModulo } from "@/config/products";
import { acessoStore } from "@/lib/reforma/stores";

/**
 * Códigos que existem só nos testes, para cobrir acessos parciais. São acrescentados à lista
 * real ao importar este arquivo; o código de verdade nunca fica em texto no repositório.
 */
export const CODIGO_TESTE = { core: "RF-TESTE-CORE", split: "RF-TESTE-SPLIT" } as const;
export const HASH_TESTE = {
  core: "a28c06e7cecc0f591595b5e8856fc1cd4647cd8988d302838f939eff7f626884",
  split: "ac3b50ceeb5725bff29d10c0f0c40b0dff61aa46e36ec6e53bd9a3288be8e236",
} as const;
accessCodes.push(
  { hash: HASH_TESTE.core, produtos: ["core"], versaoMaxima: "1.1" },
  { hash: HASH_TESTE.split, produtos: ["core", "split"], versaoMaxima: "1.1" },
);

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
