/**
 * Relatório de uma simulação: entradas, indicadores, tabelas e gráfico, organizados a partir do
 * que o motor calcula. Alimenta o PDF, os cartões do Histórico e o "Comparar duas". Não calcula
 * imposto: chama o motor recebido (montado com a versão e os ajustes da simulação) e só organiza,
 * soma para exibição e formata os resultados.
 */
import type { MotorMontado } from "@/hooks/use-engine";
import { nomeCenario } from "@/lib/reforma/ajustes";
import { brl, numeroAte, percent, pontosPercentuais, sinal } from "@/lib/reforma/format";
import type { Simulacao, TipoSimulacao } from "@/lib/reforma/historico";
import { paraItensDoMotor, type EstadoComparador } from "@/lib/reforma/modulos/comparador";
import {
  motivoIndisponivel,
  paraPlanInput,
  type EstadoPlanejamento,
} from "@/lib/reforma/modulos/planejamento";
import { mixSplitValido, paraSplitInput, type EstadoSplit } from "@/lib/reforma/modulos/split";
import {
  anoComparacao,
  camposDoRegime,
  paraCalcInput,
  type EstadoCalculadora,
} from "@/lib/reforma/simulacao";
import { colunasComValor, rotuloAno, tributosAtuais } from "../calculadora/series";

export type FormatoValor = "brl" | "pct" | "pp" | "numero" | "dias" | "texto";

export interface ItemRelatorio {
  /** Identifica o item entre duas simulações do mesmo tipo (Comparar duas). */
  chave: string;
  rotulo: string;
  /** Rótulo sem o ano, usado quando as duas simulações comparam anos diferentes. */
  rotuloComparacao?: string | undefined;
  valor: number | string;
  formato: FormatoValor;
}

/** Célula que ocupa várias colunas (o motivo de um regime indisponível, por exemplo). */
export interface CelulaMesclada {
  texto: string;
  colunas: number;
}
export type CelulaRelatorio = string | CelulaMesclada;
export const textoCelula = (celula: CelulaRelatorio) =>
  typeof celula === "string" ? celula : celula.texto;

export interface TabelaRelatorio {
  titulo: string;
  colunas: string[];
  linhas: CelulaRelatorio[][];
  /** Índices das colunas numéricas (alinhadas à direita). */
  numericas: number[];
  /** Linha a destacar (o ano escolhido, por exemplo). */
  destaque?: number | undefined;
  /** Última linha é de total. */
  comTotal?: boolean | undefined;
}

/** Cores em hexadecimal (tema claro), as mesmas séries da tela, para o PDF. */
export const COR_SERIE = {
  irpj: "#6a4ce2",
  atuais: "#f47230",
  cbs: "#257de0",
  ibs: "#ee7fac",
} as const;

export type GraficoRelatorio =
  | {
      tipo: "empilhado";
      titulo: string;
      series: { rotulo: string; cor: string }[];
      colunas: { rotulo: string; valores: number[]; destaque?: boolean | undefined }[];
    }
  | { tipo: "barras"; titulo: string; barras: { rotulo: string; valor: number }[] };

export interface Relatorio {
  tipo: TipoSimulacao;
  titulo: string;
  cenario: string;
  entradas: ItemRelatorio[];
  indicadores: ItemRelatorio[];
  /** Dois ou três indicadores para o cartão do Histórico. */
  destaques: ItemRelatorio[];
  tabelas: TabelaRelatorio[];
  grafico: GraficoRelatorio | null;
  notas: string[];
}

export const TITULO_DO_TIPO: Record<TipoSimulacao, string> = {
  calculadora: "Calculadora IBS e CBS",
  split: "Split payment",
  planejamento: "Planejamento tributário",
  comparador: "Comparador item a item",
};

const dias = (n: number) => `${numeroAte(n, 0)} ${n === 1 ? "dia" : "dias"}`;

export function formatarValor(valor: number | string, formato: FormatoValor): string {
  if (typeof valor === "string") return valor;
  switch (formato) {
    case "brl":
      return brl(valor);
    case "pct":
      return percent(valor);
    case "pp":
      return pontosPercentuais(valor);
    case "dias":
      return dias(valor);
    case "numero":
      return numeroAte(valor);
    default:
      return String(valor);
  }
}

export const formatarItem = (item: ItemRelatorio) => formatarValor(item.valor, item.formato);

/** Diferença B − A de um item numérico, já formatada; null quando não se aplica. */
export function diferencaItens(a: ItemRelatorio, b: ItemRelatorio): string | null {
  if (typeof a.valor !== "number" || typeof b.valor !== "number" || a.formato !== b.formato)
    return null;
  const d = b.valor - a.valor;
  switch (a.formato) {
    case "brl":
      return `${sinal(d)}${brl(d)}`;
    case "pct":
    case "pp":
      return pontosPercentuais(d);
    case "dias":
      return `${sinal(d)}${dias(d)}`;
    case "numero":
      return `${sinal(d)}${numeroAte(d)}`;
    default:
      return null;
  }
}

const item = (
  chave: string,
  rotulo: string,
  valor: number | string,
  formato: FormatoValor,
  rotuloComparacao?: string,
): ItemRelatorio => ({ chave, rotulo, valor, formato, rotuloComparacao });

const destacar = (indicadores: ItemRelatorio[], chaves: string[]) =>
  chaves.flatMap((c) => indicadores.filter((i) => i.chave === c));

/* ------------------------------------------------------------------ Calculadora */

function relatorioCalculadora(dados: EstadoCalculadora, { engine, data }: MotorMontado) {
  const { entrada } = dados;
  const ano = anoComparacao(dados.ano);
  const setor = data.sectors.find((s) => s.name === entrada.setor) ?? data.sectors[0];
  const campos = camposDoRegime(entrada, setor, engine.params);
  const input = paraCalcInput(entrada, data, engine.params);
  const linhas = engine.timeline(input);
  const hoje = linhas.find((l) => l.ano === "HOJE") ?? engine.calc(input, "HOJE");
  const noAno = linhas.find((l) => l.ano === ano) ?? engine.calc(input, ano);

  const entradas: ItemRelatorio[] = [
    item("regime", "Regime", entrada.regime, "texto"),
    item("setor", "Setor", input.setor, "texto"),
    item("R", "Faturamento mensal", entrada.R, "brl"),
  ];
  if (campos.compras)
    entradas.push(
      item("Cb", "Compras de bens com crédito", entrada.Cb, "brl"),
      item("Cs", "Compras de serviços com crédito", entrada.Cs, "brl"),
    );
  if (campos.simples)
    entradas.push(
      item("rbt12", "Receita dos últimos 12 meses (RBT12)", entrada.rbt12, "brl"),
      item("anexo", "Anexo do Simples", `Anexo ${entrada.anexo}`, "texto"),
      item("opcao", "IBS e CBS no Simples", entrada.opcao, "texto"),
    );
  if (campos.mei) entradas.push(item("tipoMei", "Atividade do MEI", entrada.tipoMei, "texto"));
  if (campos.margem) entradas.push(item("margem", "Margem de lucro", entrada.margem, "pct"));
  if (campos.icms && setor)
    entradas.push(item("icms", "ICMS efetivo", input.icms ?? setor.icms, "pct"));
  if (campos.iss && setor) entradas.push(item("iss", "ISS efetivo", input.iss ?? setor.iss, "pct"));
  if (campos.ipi && entrada.ipi > 0) entradas.push(item("ipi", "IPI médio", entrada.ipi, "pct"));
  if (input.mix)
    entradas.push(
      item(
        "mix",
        "Vendas por tratamento (Módulo A)",
        input.mix.map((l) => `${l.tratamento}: ${percent(l.pct, 0)}`).join("; "),
        "texto",
      ),
    );
  const credFator = input.credFator ?? 1;
  const pst = input.pst ?? 0;
  if (credFator !== 1)
    entradas.push(item("credFator", "Crédito aproveitado (Módulo B)", credFator, "pct"));
  if (pst > 0) entradas.push(item("pst", "Vendas com ICMS-ST (Módulo C)", pst, "pct"));
  entradas.push(item("ano", "Ano comparado com hoje", String(ano), "texto"));

  const indicadores = [
    item("hoje", "Imposto mensal hoje", hoje.total, "brl"),
    item("cargaHoje", "Carga efetiva hoje", hoje.pct, "pct"),
    item(
      "noAno",
      `Imposto mensal em ${ano}`,
      noAno.total,
      "brl",
      "Imposto mensal no ano comparado",
    ),
    item("cargaAno", `Carga efetiva em ${ano}`, noAno.pct, "pct", "Carga efetiva no ano comparado"),
    item("diferenca", "Diferença mensal", noAno.total - hoje.total, "brl"),
    item("diferencaPp", "Diferença na carga", noAno.pct - hoje.pct, "pp"),
    item("ibscbs", `IBS e CBS líquidos em ${ano}`, noAno.ibscbs, "brl", "IBS e CBS líquidos"),
  ];

  const colunas = colunasComValor(linhas);
  const tabela: TabelaRelatorio = {
    titulo: "Imposto mensal ano a ano",
    colunas: ["Ano", ...colunas.map((c) => c.rotulo), "Total", "Carga"],
    linhas: linhas.map((l) => [
      rotuloAno(l.ano),
      ...colunas.map((c) => brl(l[c.chave])),
      brl(l.total),
      percent(l.pct),
    ]),
    numericas: Array.from({ length: colunas.length + 2 }, (_, i) => i + 1),
    destaque: linhas.findIndex((l) => l.ano === ano),
  };

  const grafico: GraficoRelatorio = {
    tipo: "empilhado",
    titulo: "Imposto mensal por ano, de hoje a 2033",
    series: [
      { rotulo: "IRPJ e CSLL", cor: COR_SERIE.irpj },
      { rotulo: "Tributos atuais e DAS", cor: COR_SERIE.atuais },
      { rotulo: "CBS", cor: COR_SERIE.cbs },
      { rotulo: "IBS", cor: COR_SERIE.ibs },
    ],
    colunas: linhas.map((l) => ({
      rotulo: rotuloAno(l.ano),
      valores: [l.irpjCsll, tributosAtuais(l), l.cbs, l.ibs],
      destaque: l.ano === ano || l.ano === "HOJE",
    })),
  };

  return {
    entradas,
    indicadores,
    destaques: destacar(indicadores, ["hoje", "noAno", "diferenca"]),
    tabelas: [tabela],
    grafico,
    notas: [
      "Tributos atuais e DAS = ICMS, ISS, IPI, PIS/Cofins e DAS, conforme o regime. No MEI e no Simples dentro do DAS, IBS e CBS estão embutidos no DAS.",
    ],
  };
}

/* ------------------------------------------------------------------ Split payment */

const MODELOS_SPLIT = [
  { chave: "bruta", nome: "Retenção bruta" },
  { chave: "liquida", nome: "Retenção líquida" },
  { chave: "personalizado", nome: "Personalizada" },
  { chave: "semRetencao", nome: "Sem retenção" },
] as const;

function relatorioSplit(dados: EstadoSplit, { engine, data }: MotorMontado) {
  const input = paraSplitInput(dados, data);
  const entradas = [
    item("R", "Faturamento mensal", dados.R, "brl"),
    item("C", "Compras com crédito de IBS e CBS", dados.C, "brl"),
    item("tratamento", "Tratamento das vendas", input.tratamento, "texto"),
    item("ano", "Ano", String(dados.ano), "texto"),
    item("prazoRecHoje", "Dias até recolher o imposto hoje", dados.prazoRecHoje, "dias"),
    item("diasCredito", "Dias até o crédito voltar ao caixa", dados.diasCredito, "dias"),
    item("taxaMes", "Custo do capital de giro (ao mês)", dados.taxaMes, "pct"),
    item(
      "crPersonalizado",
      "Crédito abatido na retenção personalizada",
      dados.crPersonalizado,
      "pct",
    ),
  ];
  const nota =
    "O split payment ainda depende de regulamentação: não há data oficial para começar e o modelo de retenção ainda será definido.";

  if (!mixSplitValido(dados.mix)) {
    const soma = dados.mix.reduce((total, l) => total + l.pct, 0);
    return {
      entradas,
      indicadores: [],
      destaques: [],
      tabelas: [],
      grafico: null,
      notas: [
        `Os meios de pagamento somam ${percent(soma)}, não 100%. Corrija o mix na ferramenta para ver o resultado.`,
        nota,
      ],
    };
  }

  const r = engine.split(input);
  const nomeModelo = (chave: (typeof MODELOS_SPLIT)[number]["chave"], nome: string) =>
    chave === "personalizado" ? `${nome} (abate ${percent(dados.crPersonalizado, 0)})` : nome;
  const indicadores = [
    item("deb", "IBS e CBS das vendas", r.deb, "brl"),
    item("cred", "Crédito das compras", r.cred, "brl"),
    item("retido", "Retido no recebimento", r.retTotal, "brl"),
    item("capitalBruta", "Capital de giro (retenção bruta)", r.modelos.bruta.capitalGiro, "brl"),
    item(
      "capitalLiquida",
      "Capital de giro (retenção líquida)",
      r.modelos.liquida.capitalGiro,
      "brl",
    ),
    item("custoAnoBruta", "Custo por ano (retenção bruta)", r.modelos.bruta.custoAno, "brl"),
  ];
  const modelos: TabelaRelatorio = {
    titulo: "Modelos de retenção",
    colunas: [
      "Modelo",
      "Retenção mensal",
      "Capital de giro",
      "Custo por mês",
      "Custo por ano",
      "% do faturamento",
    ],
    linhas: MODELOS_SPLIT.map(({ chave, nome }) => {
      const m = r.modelos[chave];
      return [
        nomeModelo(chave, nome),
        brl(m.retencao),
        brl(m.capitalGiro),
        brl(m.custoMes),
        brl(m.custoAno),
        percent(m.pctFat, 2),
      ];
    }),
    numericas: [1, 2, 3, 4, 5],
  };
  const totalVendas = r.linhas.reduce((t, l) => t + l.venda, 0);
  const totalDebito = r.linhas.reduce((t, l) => t + l.debito, 0);
  const meios: TabelaRelatorio = {
    titulo: "Meios de pagamento (retenção bruta)",
    colunas: ["Meio", "Parte", "Prazo", "Vendas", "IBS e CBS", "Retido", "Capital de giro"],
    linhas: [
      ...r.linhas.map((l) => [
        l.split ? l.meio : `${l.meio} (fora do split)`,
        percent(l.pct, 0),
        dias(l.prazo),
        brl(l.venda),
        brl(l.debito),
        brl(l.retido),
        brl(l.capital),
      ]),
      [
        "Total",
        percent(r.mixTotal, 0),
        "",
        brl(totalVendas),
        brl(totalDebito),
        brl(r.retTotal),
        brl(r.capitalBase),
      ],
    ],
    numericas: [1, 2, 3, 4, 5, 6],
    comTotal: true,
  };
  return {
    entradas,
    indicadores,
    destaques: destacar(indicadores, ["retido", "capitalBruta", "custoAnoBruta"]),
    tabelas: [modelos, meios],
    grafico: {
      tipo: "barras" as const,
      titulo: "Capital de giro preso no caixa, por modelo",
      barras: MODELOS_SPLIT.map(({ chave, nome }) => ({
        rotulo: nomeModelo(chave, nome),
        valor: r.modelos[chave].capitalGiro,
      })),
    },
    notas: [nota],
  };
}

/* ------------------------------------------------------------------ Planejamento */

function relatorioPlanejamento(dados: EstadoPlanejamento, { engine, data }: MotorMontado) {
  const input = paraPlanInput(dados, data);
  const plano = engine.plan(input);
  const { melhor, ranking, fatorRBloco: fr } = plano;
  const ano = dados.ano;

  const entradas = [
    item("setor", "Setor", input.setor, "texto"),
    item("R", "Faturamento mensal", dados.R, "brl"),
    item("Cb", "Compras de bens com crédito", dados.Cb, "brl"),
    item("Cs", "Compras de serviços com crédito", dados.Cs, "brl"),
    item("folha", "Folha mensal (com pró-labore)", dados.folha, "brl"),
    item("margem", "Margem de lucro (Lucro Real)", dados.margem, "pct"),
    item("rbt12", "Receita dos últimos 12 meses (RBT12)", dados.rbt12, "brl"),
    item("fatorR", "Atividade sujeita ao Fator R", dados.fatorR ? "Sim" : "Não", "texto"),
    item("anexo", "Anexo do Simples usado", `Anexo ${plano.anexo}`, "texto"),
    item("tipoMei", "Atividade do MEI", dados.tipoMei, "texto"),
    item("ano", "Ano comparado com hoje", String(ano), "texto"),
  ];
  if (dados.ipi > 0) entradas.splice(5, 0, item("ipi", "IPI médio", dados.ipi, "pct"));

  const segundo = ranking[1];
  const indicadores = [
    item(
      "melhor",
      `Menor carga em ${ano}`,
      melhor?.nome ?? "Nenhum regime disponível",
      "texto",
      "Menor carga",
    ),
    ...(melhor
      ? [
          item("melhorTotal", "Imposto mensal no regime de menor carga", melhor.totalAno, "brl"),
          item("melhorCarga", "Carga no regime de menor carga", melhor.carga, "pct"),
        ]
      : []),
    ...(melhor && segundo
      ? [
          item(
            "vantagem",
            `Vantagem sobre o 2º (${segundo.nome})`,
            segundo.totalAno - melhor.totalAno,
            "brl",
            "Vantagem sobre o 2º colocado",
          ),
        ]
      : []),
    ...(fr.aplicavel ? [item("fatorRAtual", "Fator R atual", fr.fatorAtual, "pct")] : []),
  ];

  const regimes: TabelaRelatorio = {
    titulo: "Regimes comparados (imposto mensal)",
    colunas: ["Regime", "Hoje", String(ano), "Variação", `Carga em ${ano}`],
    linhas: plano.rows.map((r) =>
      r.disponivel
        ? [
            r.nome,
            brl(r.totalHoje),
            brl(r.totalAno),
            `${sinal(r.delta)}${brl(r.delta)}`,
            percent(r.carga),
          ]
        : [r.nome, { texto: `Indisponível: ${motivoIndisponivel(r, engine.params)}`, colunas: 4 }],
    ),
    numericas: [1, 2, 3, 4],
    destaque: melhor ? plano.rows.findIndex((r) => r.key === melhor.key) : undefined,
  };
  const tabelas = [regimes];
  if (fr.aplicavel)
    tabelas.push({
      titulo: "Fator R (folha ÷ receita dos últimos 12 meses)",
      colunas: ["Item", "Valor"],
      linhas: [
        ["Fator R atual", percent(fr.fatorAtual)],
        ["Mínimo para o Anexo III", "28%"],
        ["DAS no Anexo V", brl(fr.dasAnexoV)],
        ["DAS no Anexo III", brl(fr.dasAnexoIII)],
        ["Folha mensal para chegar a 28%", brl(fr.folhaNecessaria)],
        ["Aumento de folha necessário", brl(fr.aumentoFolha)],
        ["Economia de DAS por mês", brl(fr.economiaDas)],
        ["Economia menos aumento de folha", `${sinal(fr.saldo)}${brl(fr.saldo)}`],
      ],
      numericas: [1],
    });

  return {
    entradas,
    indicadores,
    destaques: destacar(indicadores, ["melhor", "melhorTotal", "melhorCarga"]),
    tabelas,
    grafico:
      ranking.length > 0
        ? {
            tipo: "barras" as const,
            titulo: `Imposto mensal em ${ano}, por regime disponível`,
            barras: ranking.map((r) => ({ rotulo: r.nome, valor: r.totalAno })),
          }
        : null,
    notas: [
      `Lucro Presumido e Real incluem um mês de encargos sobre a folha (${percent(engine.params.encargos, 0)}). A comparação do Fator R não inclui FGTS, férias, 13º nem o IRPF sobre o pró-labore extra.`,
    ],
  };
}

/* ------------------------------------------------------------------ Comparador */

const MAX_BARRAS_COMPARADOR = 15;

function relatorioComparador(dados: EstadoComparador, { engine, data }: MotorMontado) {
  const { config } = dados;
  const calculaveis = dados.itens.filter((i) => i.preco > 0);
  const r = engine.compare(config, paraItensDoMotor(calculaveis, data));
  const simples = config.regime === "Simples Nacional";

  const entradas = [
    item("regime", "Regime", config.regime, "texto"),
    ...(simples
      ? [
          item("opcao", "IBS e CBS no Simples", config.opcao, "texto"),
          item("rbt12", "Receita dos últimos 12 meses (RBT12)", config.rbt12, "brl"),
          item("anexo", "Anexo do Simples", `Anexo ${config.anexo}`, "texto"),
        ]
      : []),
    item("ano", "Ano comparado com hoje", String(config.ano), "texto"),
    item("itens", "Itens com preço", r.rows.length, "numero"),
  ];
  const indicadores = [
    item("antes", "Imposto no mês hoje", r.totalAntes, "brl"),
    item(
      "depois",
      `Imposto no mês em ${config.ano}`,
      r.totalDepois,
      "brl",
      "Imposto no mês no ano comparado",
    ),
    item("variacao", "Variação no mês", r.variacaoTotal, "brl"),
    item(
      "variacaoPct",
      "Variação percentual",
      r.totalAntes === 0 ? 0 : r.variacaoTotal / r.totalAntes,
      "pct",
    ),
  ];
  const tabela: TabelaRelatorio = {
    titulo: "Itens (valores do mês, pela quantidade vendida)",
    colunas: ["Item", "Tratamento", "Qtd./mês", "Hoje", String(config.ano), "Variação", "Var. %"],
    linhas: r.rows.map((l) => [
      l.nome,
      l.tratamento,
      numeroAte(l.qtd),
      brl(l.antesMes),
      brl(l.depoisMes),
      `${sinal(l.variacaoMes)}${brl(l.variacaoMes)}`,
      `${sinal(l.variacaoPct)}${percent(l.variacaoPct)}`,
    ]),
    numericas: [2, 3, 4, 5, 6],
  };
  const maiores = [...r.rows]
    .sort((a, b) => Math.abs(b.variacaoMes) - Math.abs(a.variacaoMes))
    .slice(0, MAX_BARRAS_COMPARADOR);
  return {
    entradas,
    indicadores,
    destaques: destacar(indicadores, ["antes", "depois", "variacao"]),
    tabelas: r.rows.length ? [tabela] : [],
    grafico: maiores.length
      ? {
          tipo: "barras" as const,
          titulo:
            r.rows.length > MAX_BARRAS_COMPARADOR
              ? `Variação do imposto no mês, ${MAX_BARRAS_COMPARADOR} itens com maior mudança`
              : "Variação do imposto no mês, por item",
          barras: maiores.map((l) => ({ rotulo: l.nome, valor: l.variacaoMes })),
        }
      : null,
    notas: r.rows.length ? [] : ["Nenhum item com preço maior que zero."],
  };
}

/* ------------------------------------------------------------------ montagem */

/** Monta o relatório de uma simulação com o motor da versão e dos ajustes dela. */
export function montarRelatorio(simulacao: Simulacao, motor: MotorMontado): Relatorio {
  const partes =
    simulacao.tipo === "calculadora"
      ? relatorioCalculadora(simulacao.dados, motor)
      : simulacao.tipo === "split"
        ? relatorioSplit(simulacao.dados, motor)
        : simulacao.tipo === "planejamento"
          ? relatorioPlanejamento(simulacao.dados, motor)
          : relatorioComparador(simulacao.dados, motor);
  return {
    tipo: simulacao.tipo,
    titulo: TITULO_DO_TIPO[simulacao.tipo],
    cenario: nomeCenario(motor.engine.scenario),
    ...partes,
  };
}

/** Linhas do "Comparar duas": une as chaves das duas listas, na ordem da primeira. */
export function linhasLadoALado(a: ItemRelatorio[], b: ItemRelatorio[]) {
  const chaves = [...new Set([...a.map((i) => i.chave), ...b.map((i) => i.chave)])];
  return chaves.map((chave) => {
    const ia = a.find((i) => i.chave === chave);
    const ib = b.find((i) => i.chave === chave);
    const rotulo =
      ia && ib && ia.rotulo !== ib.rotulo
        ? (ia.rotuloComparacao ?? ia.rotulo)
        : (ia?.rotulo ?? ib?.rotulo ?? chave);
    return {
      chave,
      rotulo,
      a: ia ? formatarItem(ia) : "—",
      b: ib ? formatarItem(ib) : "—",
      diferenca: ia && ib ? diferencaItens(ia, ib) : null,
    };
  });
}
