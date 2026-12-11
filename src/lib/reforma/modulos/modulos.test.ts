import { describe, expect, it } from "vitest";
import { createEngine, type RFData } from "../engine";
import rfData from "../rfData.json";
import {
  CHECKLIST,
  STATUS_CHECKLIST,
  checklistSchema,
  comProgresso,
  progressoGeral,
  progressoPorArea,
  proximasAcoes,
} from "./checklist";
import {
  COMPARADOR_PADRAO,
  ITENS_EXEMPLO,
  MAX_ITENS,
  comparadorSchema,
  exportarCsv,
  importarCsv,
  paraItensDoMotor,
} from "./comparador";
import { ESTADO_CALCULADORA_INICIAL, MAX_LINHAS_MIX, estadoCalculadoraSchema } from "../simulacao";
import { comTratamentoNoMixA } from "./classificacao";
import { PLANEJAMENTO_PADRAO, paraPlanInput, planejamentoSchema } from "./planejamento";
import { MIX_PADRAO, SPLIT_PADRAO, mixSplitValido, paraSplitInput, splitSchema } from "./split";

const data = rfData as unknown as RFData;
const senado = createEngine(data, { scenarioIndex: 0 });
const tcu = createEngine(data, { scenarioIndex: 1 });

describe("Split payment", () => {
  it("padrão da planilha: mix de seis meios somando 100%", () => {
    expect(MIX_PADRAO.map((l) => l.pct)).toEqual([0.35, 0.1, 0.25, 0.15, 0.1, 0.05]);
    expect(MIX_PADRAO.find((l) => l.meio === "Dinheiro")?.split).toBe(false);
    expect(mixSplitValido(MIX_PADRAO)).toBe(true);
    expect(mixSplitValido(MIX_PADRAO.map((l) => ({ ...l, pct: 0.1 })))).toBe(false);
  });

  it("capital de giro de referência: R$ 46.618 (bruta) e R$ 15.821 (líquida) no cenário do TCU", () => {
    const s = tcu.split(paraSplitInput(SPLIT_PADRAO, data));
    expect(s.modelos.bruta.capitalGiro).toBeCloseTo(46618.0, 0);
    expect(s.modelos.liquida.capitalGiro).toBeCloseTo(15821.35, 1);
    expect(s.modelos.semRetencao.capitalGiro).toBe(0);
  });

  it("no cenário padrão (Senado) os mesmos dados dão os valores dos testes do motor", () => {
    const s = senado.split(paraSplitInput(SPLIT_PADRAO, data));
    expect(s.modelos.bruta.capitalGiro).toBeCloseTo(43631.22, 2);
    expect(s.modelos.liquida.capitalGiro).toBeCloseTo(14807.69, 2);
  });

  it("estado salvo danificado volta ao padrão campo a campo e mantém um meio por linha", () => {
    const lido = splitSchema.parse({ ...SPLIT_PADRAO, R: "x", ano: 2026, mix: [MIX_PADRAO[5]] });
    expect(lido.R).toBe(500000);
    expect(lido.ano).toBe(2027);
    expect(lido.mix.map((l) => l.meio)).toEqual(MIX_PADRAO.map((l) => l.meio));
  });

  it("tratamento inexistente na versão volta ao primeiro", () => {
    expect(paraSplitInput({ ...SPLIT_PADRAO, tratamento: "X" }, data).tratamento).toBe(
      data.treatments[0].name,
    );
  });
});

describe("Planejamento", () => {
  it("reproduz o caso de referência (Fator R, melhor regime Simples DAS)", () => {
    const p = senado.plan(paraPlanInput(PLANEJAMENTO_PADRAO, data));
    expect(p.anexo).toBe("V");
    expect(p.melhor?.key).toBe("SD");
    expect(p.melhor?.totalAno).toBeCloseTo(19075, 2);
    expect(p.fatorRBloco.saldo).toBeCloseTo(45, 2);
  });

  it("setor removido volta ao primeiro e campos inválidos voltam ao padrão", () => {
    const lido = planejamentoSchema.parse({ ...PLANEJAMENTO_PADRAO, folha: -1, setor: "Velho" });
    expect(lido.folha).toBe(22000);
    expect(paraPlanInput(lido, data).setor).toBe(data.sectors[0].name);
  });
});

describe("Comparador", () => {
  it("oito itens de exemplo: R$ 63.612 antes e R$ 69.535 depois no Presumido em 2027 (TCU)", () => {
    const r = tcu.compare(COMPARADOR_PADRAO.config, paraItensDoMotor(ITENS_EXEMPLO, data));
    expect(ITENS_EXEMPLO).toHaveLength(8);
    expect(r.totalAntes).toBeCloseTo(63612.35, 2);
    expect(r.totalDepois).toBeCloseTo(69534.95, 2);
  });

  it("no cenário padrão (Senado) dá R$ 67.413,94 depois", () => {
    const r = senado.compare(COMPARADOR_PADRAO.config, paraItensDoMotor(ITENS_EXEMPLO, data));
    expect(r.totalDepois).toBeCloseTo(67413.94, 2);
  });

  it("descarta só o item danificado e limita a 40 itens", () => {
    const lido = comparadorSchema.parse({
      config: { regime: "Inválido" },
      itens: [ITENS_EXEMPLO[0], { nome: "" }, ...Array(50).fill(ITENS_EXEMPLO[1])],
    });
    expect(lido.config.regime).toBe("Lucro Presumido");
    expect(lido.itens).toHaveLength(MAX_ITENS);
    expect(lido.itens[0].nome).toBe("Notebook");
  });

  it("exporta e importa CSV sem perder dados", () => {
    const csv = exportarCsv(ITENS_EXEMPLO);
    expect(csv.startsWith("\ufeffnome;tipo;tratamento;preco")).toBe(true);
    const { itens, erros } = importarCsv(csv, data);
    expect(erros).toEqual([]);
    expect(itens.map(({ id: _id, ...resto }) => resto)).toEqual(
      ITENS_EXEMPLO.map(({ id: _id, ...resto }) => resto),
    );
  });

  it("protege contra fórmulas e aspas no CSV exportado", () => {
    const csv = exportarCsv([{ ...ITENS_EXEMPLO[0], nome: '=HYPERLINK("x";"y")' }]);
    expect(csv).toContain(`"'=HYPERLINK(""x"";""y"")"`);
    const { itens } = importarCsv(csv, data);
    expect(itens[0].nome).toBe('=HYPERLINK("x";"y")');
  });

  it("aceita vírgula como separador, sinônimos e acentos no cabeçalho", () => {
    const csv =
      'Produto,Preço,Qtd,Tributo,Alíquota,Tratamento\nCaneta,"2,50",100,icms,18,alíquota zero\n';
    const { itens, erros } = importarCsv(csv, data);
    expect(erros).toEqual([]);
    expect(itens[0]).toMatchObject({
      nome: "Caneta",
      preco: 2.5,
      qtd: 100,
      tributoAtual: "ICMS",
      aliqAtual: 0.18,
      tratamento: "Alíquota zero",
    });
  });

  it("aponta a linha de cada erro e importa as linhas boas", () => {
    const csv = "nome;preco;tratamento\nBom;10;\nRuim;abc;\nSem trat;5;Inventado\n;7;\n";
    const { itens, erros } = importarCsv(csv, data);
    expect(itens.map((i) => i.nome)).toEqual(["Bom"]);
    expect(erros).toEqual([
      "Linha 3: preço inválido.",
      'Linha 4: tratamento "Inventado" não existe.',
      "Linha 5: nome vazio.",
    ]);
  });

  it("recusa cabeçalho sem nome e preço", () => {
    expect(importarCsv("a;b\n1;2", data).erros[0]).toContain('"nome" e "preco"');
    expect(importarCsv("", data).erros).toEqual(["O arquivo está vazio."]);
  });
});

describe("Checklist", () => {
  it("54 ações em 9 áreas e os mesmos status do checklist.json", () => {
    expect(CHECKLIST.items).toHaveLength(54);
    expect(CHECKLIST.areas).toHaveLength(9);
    expect([...STATUS_CHECKLIST]).toEqual(CHECKLIST.status);
  });

  it("progresso ignora as ações que não se aplicam", () => {
    let estado = checklistSchema.parse({});
    expect(progressoGeral(estado)).toEqual({ concluidas: 0, aplicaveis: 54, pct: 0 });
    estado = comProgresso(estado, 1, { status: "Concluído" });
    estado = comProgresso(estado, 2, { status: "Não se aplica" });
    expect(progressoGeral(estado)).toEqual({ concluidas: 1, aplicaveis: 53, pct: 1 / 53 });
    const area0 = progressoPorArea(estado)[0];
    expect(area0).toMatchObject({ concluidas: 1, aplicaveis: 5 });
  });

  it("volta a remover a ação quando ela fica como nova", () => {
    let estado = comProgresso({ itens: {} }, 3, { responsavel: "Ana" });
    expect(Object.keys(estado.itens)).toEqual(["3"]);
    estado = comProgresso(estado, 3, { responsavel: "" });
    expect(estado.itens).toEqual({});
  });

  it("descarta ids que não existem e status inválidos", () => {
    const lido = checklistSchema.parse({
      itens: { "999": { status: "Concluído" }, "4": { status: "Pronto", notas: "ok" } },
    });
    expect(lido.itens).toEqual({ "4": { status: "Não iniciado", responsavel: "", notas: "ok" } });
  });

  it("próximas ações seguem o prazo e põem as em andamento primeiro", () => {
    const estado = comProgresso({ itens: {} }, 2, { status: "Em andamento" });
    const proximas = proximasAcoes(estado, 3);
    expect(proximas[0].id).toBe(2);
    expect(proximas.every((a) => a.when === CHECKLIST.when[0])).toBe(true);
    const tudoFeito = CHECKLIST.items.reduce(
      (e, a) => comProgresso(e, a.id, { status: "Concluído" }),
      { itens: {} },
    );
    expect(proximasAcoes(tudoFeito)).toEqual([]);
  });
});

describe("Classificação → Módulo A da Calculadora", () => {
  const base = structuredClone(ESTADO_CALCULADORA_INICIAL);

  it("liga o Módulo A com o tratamento cobrindo 100% quando ele está desligado", () => {
    const { estado, efeito } = comTratamentoNoMixA(base, "Alíquota zero");
    expect(efeito).toBe("ativado");
    expect(estado.entrada.avancado.mixAtivo).toBe(true);
    expect(estado.entrada.avancado.mix).toEqual([{ tratamento: "Alíquota zero", pct: 1 }]);
    // Não muda o original nem os outros campos.
    expect(base.entrada.avancado.mixAtivo).toBe(false);
    expect(estado.entrada.R).toBe(base.entrada.R);
    expect(estadoCalculadoraSchema.safeParse(estado).success).toBe(true);
  });

  it("acrescenta com 0% quando o Módulo A já está ligado, sem repetir tratamento", () => {
    const ligado = comTratamentoNoMixA(base, "Padrão (sem redução)").estado;
    const { estado, efeito } = comTratamentoNoMixA(ligado, "Redução de 60%");
    expect(efeito).toBe("adicionado");
    expect(estado.entrada.avancado.mix).toEqual([
      { tratamento: "Padrão (sem redução)", pct: 1 },
      { tratamento: "Redução de 60%", pct: 0 },
    ]);
    const repetido = comTratamentoNoMixA(estado, "Redução de 60%");
    expect(repetido.efeito).toBe("ja-existe");
    expect(repetido.estado).toBe(estado);
  });

  it("não passa do limite de linhas do Módulo A", () => {
    const cheio = structuredClone(base);
    cheio.entrada.avancado.mixAtivo = true;
    cheio.entrada.avancado.mix = Array.from({ length: MAX_LINHAS_MIX }, (_, i) => ({
      tratamento: `T${i}`,
      pct: i === 0 ? 1 : 0,
    }));
    const { estado, efeito } = comTratamentoNoMixA(cheio, "Alíquota zero");
    expect(efeito).toBe("cheio");
    expect(estado.entrada.avancado.mix).toHaveLength(MAX_LINHAS_MIX);
  });
});
