import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

/** O app não pode chamar nenhum servidor externo. */
function vigiarRede(page: Page) {
  const externas: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.protocol.startsWith("http") && url.hostname !== "127.0.0.1") externas.push(r.url());
  });
  return externas;
}

/** O código real não fica no repositório: informe-o em RF_CODIGO_ACESSO para rodar estes testes. */
const CODIGO = process.env["RF_CODIGO_ACESSO"] ?? "";
test.skip(!CODIGO, "Defina RF_CODIGO_ACESSO com o código de acesso.");

async function entrar(page: Page, codigo = CODIGO) {
  await page.goto("/");
  await page.getByRole("textbox", { name: /código de acesso/i }).fill(codigo);
  await page.keyboard.press("Enter");
  // No celular o menu principal fica oculto; a seção "Seu kit" aparece nos dois tamanhos.
  await expect(page.getByRole("region", { name: "Seu kit" })).toBeVisible();
}

test("código → calculadora → salvar → histórico → PDF", async ({ page }) => {
  const externas = vigiarRede(page);
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(String(e)));

  await entrar(page);
  await page.goto("/calculadora");
  await expect(page.getByText(/R\$\s17\.530,00/).first()).toBeVisible();

  await page.getByRole("button", { name: "Salvar no histórico" }).click();
  await page.getByLabel("Nome da simulação").fill("Fluxo e2e");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText(/“Fluxo e2e” foi salva/)).toBeVisible();

  await page.getByRole("link", { name: "Ver histórico" }).click();
  await expect(page).toHaveURL(/\/historico$/);
  const cartao = page.locator("article", { has: page.getByRole("heading", { name: "Fluxo e2e" }) });
  await expect(cartao.getByText(/R\$\s17\.530,00/)).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    cartao.getByRole("button", { name: "PDF" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^reforma-facil-fluxo-e2e-\d{4}-\d\d-\d\d\.pdf$/);
  const caminho = await download.path();
  expect(readFileSync(caminho).subarray(0, 5).toString()).toBe("%PDF-");

  expect(externas).toEqual([]);
  expect(erros).toEqual([]);
});

const TELAS = [
  "/",
  "/calculadora",
  "/linha-do-tempo",
  "/parametros",
  "/historico",
  "/atualizacoes",
  "/modulos",
  "/modulos/split",
  "/modulos/planejamento",
  "/modulos/classificacao",
  "/modulos/checklist",
  "/modulos/comparador",
  "/privacidade",
];

/** WCAG 2.1 A/AA e boas práticas do axe: qualquer violação reprova. */
async function violacoes(page: Page, tela: string) {
  const r = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"])
    .analyze();
  return r.violations.map((v) => `${tela}: ${v.id} [${v.impact}] ${v.nodes[0]?.target.join(" ")}`);
}

test("acessibilidade e largura: nenhuma violação do axe nem rolagem lateral", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("textbox", { name: /código de acesso/i })).toBeVisible();
  expect(await violacoes(page, "acesso")).toEqual([]);

  await entrar(page);
  for (const tela of TELAS) {
    await page.goto(tela);
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await violacoes(page, tela)).toEqual([]);
    const largura = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(largura, `rolagem lateral em ${tela}`).toBeLessThanOrEqual(page.viewportSize()!.width);
  }
});
