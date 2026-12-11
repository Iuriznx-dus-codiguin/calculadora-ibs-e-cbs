import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { AJUSTES_PADRAO } from "@/lib/reforma/ajustes";
import { criarSimulacao, historicoStore } from "@/lib/reforma/historico";
import { ESTADO_CALCULADORA_INICIAL } from "@/lib/reforma/simulacao";
import { CODIGO_TESTE, HASH_TESTE, ativarAcesso, renderApp } from "./render-app";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const reais = (valor: string) => new RegExp(`R\\$\\s${valor.replace(/\./g, "\\.")}`);

describe("tela de acesso", () => {
  it("recusa código errado e libera com um código válido", async () => {
    renderApp("/");
    const campo = await screen.findByRole("textbox", { name: /código de acesso/i });
    fireEvent.change(campo, { target: { value: "RF-NAO-EXISTE" } });
    fireEvent.submit(campo.closest("form")!);
    expect(await screen.findByText(/Código não encontrado/)).toBeInTheDocument();

    fireEvent.change(campo, { target: { value: CODIGO_TESTE.core.toLowerCase() } });
    fireEvent.submit(campo.closest("form")!);
    expect(await screen.findByRole("navigation", { name: "Menu principal" })).toBeInTheDocument();
    expect(localStorage.getItem("rf:v1:acesso")).toContain(HASH_TESTE.core);
    expect(localStorage.getItem("rf:v1:acesso")).not.toMatch(/teste/i);
  });

  it("a página de privacidade abre sem código", async () => {
    renderApp("/privacidade");
    expect(
      await screen.findByRole("heading", { name: "Seus dados ficam com você" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Menu principal" })).toBeNull();
  });

  it("apagar os dados remove todas as chaves rf: e mantém a confirmação na tela", async () => {
    ativarAcesso(HASH_TESTE.core);
    const gravado = historicoStore.write({
      simulacoes: [
        criarSimulacao("calculadora", ESTADO_CALCULADORA_INICIAL, {
          nome: "Teste",
          ajustes: AJUSTES_PADRAO,
          versao: "1.1",
        }),
      ],
    });
    expect(gravado.ok).toBe(true);
    renderApp("/privacidade");
    expect(
      await screen.findByText("Há 2 itens salvos pelo app neste navegador."),
    ).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Apagar todos os dados do app" }));
    fireEvent.click(await screen.findByRole("button", { name: "Apagar tudo" }));
    expect(
      await screen.findByText("Pronto: os dados do app foram apagados deste navegador."),
    ).toBeInTheDocument();
    expect(Object.keys(localStorage).filter((k) => k.startsWith("rf:"))).toEqual([]);
    // Sem o acesso, a página continua aberta, agora na moldura pública (sem o menu do app).
    expect(screen.queryByRole("navigation", { name: "Menu principal" })).toBeNull();
  });
});

describe("Calculadora", () => {
  it("mostra o resultado do motor e salva no histórico", async () => {
    ativarAcesso(HASH_TESTE.core);
    renderApp("/calculadora");
    expect((await screen.findAllByText(reais("17.530,00"))).length).toBeGreaterThan(0);
    expect(screen.getAllByText(reais("25.638,89")).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Salvar no histórico" }));
    const dialogo = await screen.findByRole("dialog", { name: "Salvar no histórico" });
    const nome = within(dialogo).getByLabelText("Nome da simulação");
    expect(nome).toHaveValue("Lucro Presumido · Serviços em geral");
    fireEvent.change(nome, { target: { value: "Minha empresa" } });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText(/“Minha empresa” foi salva/)).toBeInTheDocument();
    const salvo = historicoStore.readOrFallback().simulacoes;
    expect(salvo.map((s) => [s.tipo, s.nome, s.versao])).toEqual([
      ["calculadora", "Minha empresa", "1.1"],
    ]);
  });
});

describe("Histórico", () => {
  const sim = (nome: string, id: string) =>
    criarSimulacao("calculadora", ESTADO_CALCULADORA_INICIAL, {
      nome,
      ajustes: AJUSTES_PADRAO,
      versao: "1.1",
      id,
    });

  it("vazio, mostra como começar", async () => {
    ativarAcesso(HASH_TESTE.core);
    renderApp("/historico");
    expect(
      await screen.findByRole("heading", { name: "Nenhuma simulação salva" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir para a Calculadora" })).toBeInTheDocument();
  });

  it("lista, renomeia e exclui simulações recalculadas pelo motor", async () => {
    ativarAcesso(HASH_TESTE.core);
    historicoStore.write({ simulacoes: [sim("Primeira", "a"), sim("Segunda", "b")] });
    renderApp("/historico");
    const primeira = (await screen.findByRole("heading", { name: "Primeira" })).closest("article")!;
    expect(within(primeira).getAllByText(reais("17.530,00")).length).toBeGreaterThan(0);

    fireEvent.click(within(primeira).getByRole("button", { name: "Renomear" }));
    const campo = within(primeira).getByLabelText("Novo nome da simulação");
    fireEvent.change(campo, { target: { value: "Renomeada" } });
    fireEvent.keyDown(campo, { key: "Enter" });
    expect(await screen.findByRole("heading", { name: "Renomeada" })).toBeInTheDocument();

    const segunda = screen.getByRole("heading", { name: "Segunda" }).closest("article")!;
    fireEvent.click(within(segunda).getByRole("button", { name: "Excluir" }));
    const confirmar = await screen.findByRole("alertdialog");
    fireEvent.click(within(confirmar).getByRole("button", { name: "Excluir" }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Segunda" })).toBeNull());
    expect(historicoStore.readOrFallback().simulacoes.map((s) => s.nome)).toEqual(["Renomeada"]);
  });
});

describe("módulos pagos", () => {
  it("sem o produto, mostra o cadeado em vez da ferramenta", async () => {
    ativarAcesso(HASH_TESTE.core);
    renderApp("/modulos/split");
    expect(
      await screen.findByRole("heading", {
        name: "Este módulo não está incluído nos seus códigos",
      }),
    ).toBeInTheDocument();
  });

  it("com o produto, carrega a ferramenta sob demanda", async () => {
    ativarAcesso(HASH_TESTE.split);
    renderApp("/modulos/split");
    expect(
      await screen.findByRole("heading", { name: /Split\s*payment/ }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Capital de giro preso no caixa, por modelo", {}, { timeout: 5000 }),
    ).toBeInTheDocument();
  });
});
