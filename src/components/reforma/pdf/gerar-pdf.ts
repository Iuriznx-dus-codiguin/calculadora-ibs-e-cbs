/**
 * PDF de uma simulação, gerado no próprio navegador com jsPDF + jspdf-autotable. As bibliotecas
 * são carregadas só quando a pessoa pede o PDF (import dinâmico), fora do pacote inicial.
 * Nada é enviado pela rede: o arquivo é montado e baixado localmente.
 */
import type { VersaoParametros } from "@/data/versoes";
import { avisoEducativo, brlCompacto } from "@/lib/reforma/format";
import type { Simulacao } from "@/lib/reforma/historico";
import { rotuloVersao } from "@/lib/reforma/versao";
import {
  COR_SERIE,
  formatarItem,
  type GraficoRelatorio,
  type ItemRelatorio,
  type Relatorio,
  type TabelaRelatorio,
} from "../historico/relatorio";

type JsPDF = import("jspdf").jsPDF;
type AutoTable = typeof import("jspdf-autotable").autoTable;

const MARCA = "Reforma Fácil — IBS e CBS";
const COR = {
  tinta: "#092443",
  suave: "#566270",
  borda: "#d7dfe8",
  fundo: "#f3f6f9",
  marca: "#10b981",
  barra: COR_SERIE.cbs,
};
const A4 = { largura: 210, altura: 297 };
const MARGEM = 16;
const LARGURA_UTIL = A4.largura - 2 * MARGEM;
/** Espaço reservado ao rodapé (aviso legal e número da página). */
const RODAPE = 22;

/**
 * As fontes padrão do PDF só têm caracteres latinos (WinAnsi). Troca espaços especiais do Intl e
 * símbolos fora dessa tabela por equivalentes simples.
 */
export function textoPdf(texto: string): string {
  return texto
    .replace(/[\u00a0\u202f\u2007\u2009]/g, " ")
    .replace(/−/g, "-")
    .replace(/→/g, "->")
    .replace(/…/g, "...")
    .replace(/[^\n -~¡-ÿ–—‘’“”•]/g, "");
}

/** "reforma-facil-calculadora-lucro-presumido-2026-12-11.pdf" */
export function nomeArquivoPdf(simulacao: Pick<Simulacao, "nome">, agora = new Date()): string {
  const base = simulacao.nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
    .replace(/-+$/, "");
  return `reforma-facil-${base || "simulacao"}-${agora.toISOString().slice(0, 10)}.pdf`;
}

const dataHora = (data: Date) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeStyle: "short" }).format(data);

interface Contexto {
  doc: JsPDF;
  autoTable: AutoTable;
  y: number;
}

function novaPaginaSePreciso(ctx: Contexto, altura: number) {
  if (ctx.y + altura > A4.altura - RODAPE) {
    ctx.doc.addPage();
    ctx.y = MARGEM;
  }
}

function tituloSecao(ctx: Contexto, texto: string) {
  novaPaginaSePreciso(ctx, 18);
  const { doc } = ctx;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(COR.tinta);
  doc.text(textoPdf(texto), MARGEM, ctx.y);
  doc.setDrawColor(COR.marca);
  doc.setLineWidth(0.6);
  doc.line(MARGEM, ctx.y + 1.8, MARGEM + 14, ctx.y + 1.8);
  ctx.y += 6;
}

function tabelaItens(ctx: Contexto, itens: ItemRelatorio[]) {
  ctx.autoTable(ctx.doc, {
    startY: ctx.y,
    margin: { left: MARGEM, right: MARGEM, bottom: RODAPE },
    body: itens.map((i) => [textoPdf(i.rotulo), textoPdf(formatarItem(i))]),
    theme: "plain",
    styles: {
      fontSize: 9,
      textColor: COR.tinta,
      cellPadding: { top: 1.6, bottom: 1.6, left: 2, right: 2 },
    },
    columnStyles: { 0: { textColor: COR.suave, cellWidth: 82 }, 1: { fontStyle: "bold" } },
    alternateRowStyles: { fillColor: COR.fundo },
  });
  ctx.y = (ctx.doc as JsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
}

function tabelaDados(ctx: Contexto, tabela: TabelaRelatorio) {
  // Tabela que cabe numa página inteira não começa no fim de outra.
  const estimada = 16 + (tabela.linhas.length + 1) * 6.5;
  if (estimada < A4.altura - RODAPE - MARGEM) novaPaginaSePreciso(ctx, estimada);
  tituloSecao(ctx, tabela.titulo);
  const ultima = tabela.linhas.length - 1;
  const alinhamento = Object.fromEntries(
    tabela.numericas.map((i) => [i, { halign: "right" as const }]),
  );
  ctx.autoTable(ctx.doc, {
    startY: ctx.y,
    margin: { left: MARGEM, right: MARGEM, bottom: RODAPE },
    head: [tabela.colunas.map(textoPdf)],
    body: tabela.linhas.map((linha) =>
      linha.map((celula) =>
        typeof celula === "string"
          ? textoPdf(celula)
          : {
              content: textoPdf(celula.texto),
              colSpan: celula.colunas,
              styles: { halign: "left" as const, textColor: COR.suave },
            },
      ),
    ),
    theme: "grid",
    styles: {
      fontSize: tabela.colunas.length > 7 ? 7.2 : 8.2,
      textColor: COR.tinta,
      lineColor: COR.borda,
      lineWidth: 0.2,
      cellPadding: 1.6,
    },
    headStyles: { fillColor: COR.tinta, textColor: "#ffffff", fontStyle: "bold" },
    columnStyles: alinhamento,
    didParseCell: (dado) => {
      if (dado.section !== "body") return;
      const destaque = dado.row.index === tabela.destaque;
      const total = tabela.comTotal && dado.row.index === ultima;
      if (destaque || total) dado.cell.styles.fontStyle = "bold";
      if (destaque) dado.cell.styles.fillColor = "#e7f8f1";
    },
  });
  ctx.y = (ctx.doc as JsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
}

function legenda(ctx: Contexto, series: { rotulo: string; cor: string }[]) {
  const { doc } = ctx;
  let x = MARGEM;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  for (const serie of series) {
    const texto = textoPdf(serie.rotulo);
    doc.setFillColor(serie.cor);
    doc.roundedRect(x, ctx.y - 2.6, 3, 3, 0.6, 0.6, "F");
    doc.setTextColor(COR.tinta);
    doc.text(texto, x + 4.5, ctx.y);
    x += 4.5 + doc.getTextWidth(texto) + 7;
  }
  ctx.y += 6;
}

/** Barras verticais empilhadas, um eixo, legenda e rótulos de total só nos anos em destaque. */
function graficoEmpilhado(ctx: Contexto, g: Extract<GraficoRelatorio, { tipo: "empilhado" }>) {
  const { doc } = ctx;
  const altura = 62;
  novaPaginaSePreciso(ctx, altura + 30);
  tituloSecao(ctx, g.titulo);
  legenda(ctx, g.series);

  const totais = g.colunas.map((c) => c.valores.reduce((t, v) => t + Math.max(0, v), 0));
  const maximo = Math.max(...totais, 1);
  const eixoX = 22;
  const largura = LARGURA_UTIL - eixoX;
  const topo = ctx.y + 4;
  const base = topo + altura;

  doc.setFontSize(7);
  doc.setTextColor(COR.suave);
  doc.setDrawColor(COR.borda);
  doc.setLineWidth(0.2);
  for (let i = 0; i <= 4; i++) {
    const y = base - (altura * i) / 4;
    doc.line(MARGEM + eixoX, y, MARGEM + LARGURA_UTIL, y);
    doc.text(textoPdf(brlCompacto((maximo * i) / 4)), MARGEM + eixoX - 2, y + 1, {
      align: "right",
    });
  }

  const passo = largura / g.colunas.length;
  const barra = Math.min(9, passo * 0.56);
  g.colunas.forEach((coluna, i) => {
    const x = MARGEM + eixoX + passo * i + (passo - barra) / 2;
    let y = base;
    coluna.valores.forEach((valor, s) => {
      if (valor <= 0) return;
      const h = (valor / maximo) * altura;
      doc.setFillColor(g.series[s]?.cor ?? COR.barra);
      doc.rect(x, y - h, barra, h, "F");
      // Separador de 0,4 mm entre segmentos, na cor do fundo.
      doc.setFillColor("#ffffff");
      doc.rect(x, y - h - 0.2, barra, 0.4, "F");
      y -= h;
    });
    doc.setFontSize(7.5);
    doc.setTextColor(COR.tinta);
    doc.text(textoPdf(coluna.rotulo), x + barra / 2, base + 4.5, { align: "center" });
    if (coluna.destaque) {
      doc.setFont("helvetica", "bold");
      doc.text(textoPdf(brlCompacto(totais[i] ?? 0)), x + barra / 2, y - 1.8, { align: "center" });
      doc.setFont("helvetica", "normal");
    }
  });
  doc.setDrawColor(COR.suave);
  doc.line(MARGEM + eixoX, base, MARGEM + LARGURA_UTIL, base);
  ctx.y = base + 12;
}

/** Barras horizontais de uma série, com linha do zero quando há valores negativos. */
function graficoBarras(ctx: Contexto, g: Extract<GraficoRelatorio, { tipo: "barras" }>) {
  const { doc } = ctx;
  const linha = 7;
  novaPaginaSePreciso(ctx, Math.min(g.barras.length, 6) * linha + 16);
  tituloSecao(ctx, g.titulo);

  doc.setFont("helvetica", "normal");
  const colunaRotulo = 62;
  const colunaValor = 26;
  const area = LARGURA_UTIL - colunaRotulo - colunaValor;
  const maiorPositivo = Math.max(0, ...g.barras.map((b) => b.valor));
  const maiorNegativo = Math.max(0, ...g.barras.map((b) => -b.valor));
  const amplitude = maiorPositivo + maiorNegativo || 1;
  const zero = MARGEM + colunaRotulo + (area * maiorNegativo) / amplitude;

  doc.setFontSize(8);
  for (const b of g.barras) {
    novaPaginaSePreciso(ctx, linha);
    const meio = ctx.y + linha / 2;
    doc.setTextColor(COR.tinta);
    const rotulo = doc.splitTextToSize(textoPdf(b.rotulo), colunaRotulo - 3) as string[];
    doc.text(rotulo[0] ?? "", MARGEM, meio + 1);
    const w = (Math.abs(b.valor) / amplitude) * area;
    const x = b.valor >= 0 ? zero : zero - w;
    if (w > 0.05) {
      doc.setFillColor(COR.barra);
      if (w > 1.6) doc.roundedRect(x, meio - 2.2, w, 4.4, 0.8, 0.8, "F");
      else doc.rect(x, meio - 2.2, w, 4.4, "F");
    }
    const valor = textoPdf(
      `${b.valor > 0.005 && maiorNegativo > 0 ? "+" : ""}${brlCompacto(b.valor)}`,
    );
    doc.setTextColor(COR.tinta);
    if (b.valor >= 0) doc.text(valor, zero + w + 1.5, meio + 1);
    else doc.text(valor, Math.max(MARGEM + colunaRotulo, x - 1.5), meio + 1, { align: "right" });
    ctx.y += linha;
  }
  if (maiorNegativo > 0) {
    doc.setDrawColor(COR.suave);
    doc.setLineWidth(0.3);
    const inicio = ctx.y - g.barras.length * linha;
    if (inicio >= MARGEM) doc.line(zero, inicio, zero, ctx.y);
  }
  ctx.y += 6;
}

function notas(ctx: Contexto, textos: string[]) {
  if (!textos.length) return;
  const { doc } = ctx;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(COR.suave);
  for (const texto of textos) {
    const linhas = doc.splitTextToSize(textoPdf(texto), LARGURA_UTIL) as string[];
    novaPaginaSePreciso(ctx, linhas.length * 4 + 2);
    doc.text(linhas, MARGEM, ctx.y);
    ctx.y += linhas.length * 4 + 2;
  }
}

function capa(
  ctx: Contexto,
  simulacao: Simulacao,
  relatorio: Relatorio,
  versao: VersaoParametros,
  agora: Date,
) {
  const { doc } = ctx;
  doc.setFillColor(COR.tinta);
  doc.rect(0, 0, A4.largura, 78, "F");
  doc.setFillColor(COR.marca);
  doc.rect(0, 78, A4.largura, 2.5, "F");

  doc.setTextColor("#ffffff");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(textoPdf(MARCA), MARGEM, 24);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(textoPdf(relatorio.titulo), MARGEM, 31);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  const nome = doc.splitTextToSize(textoPdf(simulacao.nome), LARGURA_UTIL) as string[];
  doc.text(nome.slice(0, 2), MARGEM, 52);

  ctx.y = 100;
  const fatos: [string, string][] = [
    ["Gerado em", dataHora(agora)],
    ["Data da simulação", dataHora(new Date(simulacao.criadaEm))],
    ["Parâmetros", rotuloVersao(versao)],
    ["Cenário", relatorio.cenario],
  ];
  for (const [rotulo, valor] of fatos) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(COR.suave);
    doc.text(textoPdf(rotulo), MARGEM, ctx.y);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(COR.tinta);
    doc.text(textoPdf(valor), MARGEM, ctx.y + 5.5);
    ctx.y += 15;
  }

  if (relatorio.destaques.length) {
    ctx.y += 4;
    const largura =
      (LARGURA_UTIL - 6 * (relatorio.destaques.length - 1)) / relatorio.destaques.length;
    relatorio.destaques.forEach((d, i) => {
      const x = MARGEM + i * (largura + 6);
      doc.setFillColor(COR.fundo);
      doc.roundedRect(x, ctx.y, largura, 24, 2, 2, "F");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(COR.suave);
      doc.text(doc.splitTextToSize(textoPdf(d.rotulo), largura - 8) as string[], x + 4, ctx.y + 6);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12.5);
      doc.setTextColor(COR.tinta);
      const valor = doc.splitTextToSize(textoPdf(formatarItem(d)), largura - 8) as string[];
      doc.text(valor[0] ?? "", x + 4, ctx.y + 19);
    });
    ctx.y += 34;
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(COR.suave);
  const privacidade = doc.splitTextToSize(
    textoPdf(
      "Este PDF foi gerado no seu navegador. Os dados da simulação ficam só neste dispositivo e não foram enviados a nenhum servidor.",
    ),
    LARGURA_UTIL,
  ) as string[];
  doc.text(privacidade, MARGEM, ctx.y);
}

function rodapes(doc: JsPDF, versao: VersaoParametros) {
  const total = doc.getNumberOfPages();
  const aviso = doc.splitTextToSize(
    textoPdf(avisoEducativo(versao.data)),
    LARGURA_UTIL,
  ) as string[];
  for (let pagina = 1; pagina <= total; pagina++) {
    doc.setPage(pagina);
    doc.setDrawColor(COR.borda);
    doc.setLineWidth(0.2);
    doc.line(MARGEM, A4.altura - RODAPE + 4, A4.largura - MARGEM, A4.altura - RODAPE + 4);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(COR.suave);
    doc.text(aviso, MARGEM, A4.altura - RODAPE + 9);
    doc.text(
      textoPdf(`${MARCA} · página ${pagina} de ${total}`),
      A4.largura - MARGEM,
      A4.altura - 7,
      {
        align: "right",
      },
    );
  }
}

/** Monta o documento (sem baixar). Separado para os testes. */
export async function montarPdf(
  simulacao: Simulacao,
  relatorio: Relatorio,
  versao: VersaoParametros,
  agora = new Date(),
): Promise<JsPDF> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  doc.setProperties({
    title: textoPdf(`${simulacao.nome} — ${relatorio.titulo}`),
    subject: textoPdf(MARCA),
    creator: textoPdf(MARCA),
  });
  const ctx: Contexto = { doc, autoTable, y: MARGEM };

  capa(ctx, simulacao, relatorio, versao, agora);

  doc.addPage();
  ctx.y = MARGEM + 4;
  tituloSecao(ctx, "Dados informados");
  tabelaItens(ctx, relatorio.entradas);
  if (relatorio.indicadores.length) {
    tituloSecao(ctx, "Indicadores");
    tabelaItens(ctx, relatorio.indicadores);
  }
  if (relatorio.grafico?.tipo === "empilhado") graficoEmpilhado(ctx, relatorio.grafico);
  else if (relatorio.grafico?.tipo === "barras") graficoBarras(ctx, relatorio.grafico);
  for (const tabela of relatorio.tabelas) tabelaDados(ctx, tabela);
  notas(ctx, relatorio.notas);

  rodapes(doc, versao);
  return doc;
}

/** Gera e baixa o PDF. Lança erro se a biblioteca não carregar (sem internet, por exemplo). */
export async function baixarPdf(
  simulacao: Simulacao,
  relatorio: Relatorio,
  versao: VersaoParametros,
  agora = new Date(),
): Promise<void> {
  const doc = await montarPdf(simulacao, relatorio, versao, agora);
  doc.save(nomeArquivoPdf(simulacao, agora));
}
