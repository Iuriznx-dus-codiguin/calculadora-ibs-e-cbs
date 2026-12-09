/**
 * Motor de cálculo — Reforma Fácil (v1.1 — 09/12/2026)
 * Porta fiel do motor de referência validado contra as planilhas (Excel) e contra o motor Python.
 * Sem dependências. Toda a lógica numérica da calculadora, do split payment e do planejamento vive aqui.
 * Os dados (alíquotas, tabelas, tratamentos, setores) vêm do rfData.json e podem ser sobrescritos pelo admin (tabela parameters).
 */

export type Ano = "HOJE" | 2026 | 2027 | 2028 | 2029 | 2030 | 2031 | 2032 | 2033;
export type Regime = "MEI" | "Simples Nacional" | "Lucro Presumido" | "Lucro Real" | "Autônomo (Pessoa Física)";
export type TipoMei = "Comércio/Indústria" | "Serviços" | "Comércio e serviços";
export type Anexo = "I" | "II" | "III" | "IV" | "V";
export type OpcaoSimples = "Dentro do DAS" | "Regime regular (híbrido)";

export interface Scenario { name: string; cbs2728: number; cbs2933: number; ibsRef: number; note: string }
export interface Treatment { name: string; reduction: number; keepCredit: boolean; legal: string; who: string }
export interface Sector { name: string; tipo: "ICMS" | "ISS"; icms: number; iss: number; treatment: string; presIrpj: number; presCsll: number; note: string }
export interface Group { name: string; examples: string; treatment: string; legal: string; proof: string; alert: string; review: boolean }
export interface SimplesTable { aliq: number[]; pd: number[]; shPisCofins: number[]; shIcmsIss: number[] }

export interface RFData {
  brand: string; version: string;
  scenarios: Scenario[];
  years: (string | number)[];
  phase: Record<string, number>; pc: Record<string, number>; res: Record<string, number>; ipi: Record<string, number>; test: Record<string, number>;
  treatments: Treatment[]; sectors: Sector[];
  params: {
    pcLp: number; pcLr: number; irpj: number; adicional: number; adicionalLimite: number; csll: number;
    sublimite: number; limitePf: number; credServAntes: number; credServDepois: number; credIcms: number;
    inssMei: number; fatorSimples: number; encargos: number; limiteMei: number; limiteLucroPresumido: number; limiteSimples: number;
  };
  simples: Record<Anexo, SimplesTable>;
  faixasInf: number[]; faixasSup: number[];
  mei: Record<string, { icms: number; iss: number; cbs: number; ibs: number }>;
  groups: Group[];
  regimes: Regime[]; anexos: Anexo[]; opcoesSimples: OpcaoSimples[]; tiposMei: TipoMei[];
}

export interface CalcInput {
  regime: Regime;
  setor: string;
  R: number;            // receita mensal
  Cb: number;           // compras de bens com crédito (mensal)
  Cs: number;           // compras de serviços com crédito (mensal)
  icms?: number | null; // alíquota efetiva de ICMS (null = padrão do setor)
  iss?: number | null;  // alíquota de ISS (null = padrão do setor)
  ipi?: number;         // alíquota média de IPI hoje
  margem?: number;      // margem de lucro (Lucro Real)
  rbt12?: number;       // receita bruta 12 meses (Simples)
  anexo?: Anexo;
  opcao?: OpcaoSimples;
  tipoMei?: TipoMei;
  mix?: { tratamento: string; pct: number }[] | null;
  credFator?: number;   // % do crédito efetivamente aproveitado (padrão 1)
  pst?: number;         // % das vendas sujeitas a ICMS-ST
}

export interface CalcResult {
  icms: number; iss: number; ipi: number; pc: number; das: number; ibscbs: number; cbs: number; ibs: number;
  irpjCsll: number; total: number; pct: number; deb: number; cred: number; taxRate: number; aplic: number; a: number; dasBase: number;
}

export interface Overrides {
  scenarioIndex?: number;
  customScenario?: Partial<Pick<Scenario, "cbs2728" | "cbs2933" | "ibsRef">>;
  params?: Partial<RFData["params"]>;
}

const yk = (y: Ano) => String(y);
/** Fator R: folha de 12 meses ÷ RBT12 ≥ 28% leva a atividade ao Anexo III (LC 123/2006, art. 18, §5º-J). */
export const FATOR_R_MINIMO = 0.28;

export function createEngine(data: RFData, ov: Overrides = {}) {
  const P = { ...data.params, ...(ov.params ?? {}) };
  const sc0 = data.scenarios[ov.scenarioIndex ?? 0];
  const sc = { ...sc0, ...(ov.customScenario ?? {}) };

  const treatment = (name: string): Treatment => {
    const t = data.treatments.find(t => t.name === name);
    if (!t) throw new Error(`Tratamento desconhecido: ${name}`);
    return t;
  };
  const sector = (name: string): Sector => {
    const s = data.sectors.find(s => s.name === name);
    if (!s) throw new Error(`Setor desconhecido: ${name}`);
    return s;
  };

  function yearParams(year: Ano) {
    let cbs: number, ibs: number;
    if (year === "HOJE") { cbs = 0; ibs = 0; }
    else if (year === 2026) { cbs = 0.009; ibs = 0.001; }
    else if (year === 2027 || year === 2028) { cbs = sc.cbs2728 - 0.001; ibs = 0.001; }
    else { cbs = sc.cbs2933; ibs = sc.ibsRef * data.phase[yk(year)]; }
    return { cbs, ibs, a: cbs + ibs, pc: data.pc[yk(year)], res: data.res[yk(year)], ipi: data.ipi[yk(year)], test: data.test[yk(year)] ?? 0 };
  }

  function calc(inp: CalcInput, year: Ano): CalcResult {
    const y = yearParams(year);
    const reg = inp.regime;
    const s = sector(inp.setor);
    const { R, Cb, Cs } = inp;
    let fICMS = s.tipo === "ICMS" ? 1 : 0;
    let fISS = s.tipo === "ISS" ? 1 : 0;
    if (reg === "Autônomo (Pessoa Física)") { fICMS = 0; fISS = 1; }
    const icmsRate = inp.icms ?? s.icms;
    let issRate = inp.iss ?? s.iss;
    if (reg === "Autônomo (Pessoa Física)" && inp.iss == null && issRate === 0) issRate = 0.05;
    const ipiRate = inp.ipi ?? 0;
    const pst = inp.pst ?? 0;
    const credFator = inp.credFator ?? 1;

    let mix = (inp.mix && inp.mix.length ? inp.mix : [{ tratamento: s.treatment, pct: 1 }]);
    const tot = mix.reduce((a, m) => a + m.pct, 0) || 1;
    mix = mix.map(m => ({ tratamento: m.tratamento, pct: m.pct / tot }));
    const a = y.a;
    let taxRate = 0, keep = 0, aplic = 0;
    for (const m of mix) {
      const t = treatment(m.tratamento);
      const ae = a * (1 - t.reduction);
      taxRate += m.pct * ae / (1 + ae);
      keep += m.pct * (t.keepCredit ? 1 : 0);
      aplic += m.pct * ae;
    }

    // IRPJ / CSLL
    let irpjCsll = 0;
    if (reg === "Lucro Presumido") {
      const base = R * s.presIrpj;
      irpjCsll = P.irpj * base + P.adicional * Math.max(0, base - P.adicionalLimite) + P.csll * R * s.presCsll;
    } else if (reg === "Lucro Real") {
      const lucro = R * (inp.margem ?? 0.10);
      irpjCsll = P.irpj * lucro + P.adicional * Math.max(0, lucro - P.adicionalLimite) + P.csll * lucro;
    }

    // Simples
    let das = 0, shpc = 0, shici = 0, aliqEf = 0, forcado = 0, optReg = 0;
    if (reg === "Simples Nacional") {
      const rbt = inp.rbt12 ?? 0;
      let faixa = 0;
      data.faixasInf.forEach((lo, i) => { if (rbt >= lo) faixa = i; });
      const t = data.simples[inp.anexo ?? "III"];
      aliqEf = rbt === 0 ? 0 : (rbt * t.aliq[faixa] / 100 - t.pd[faixa]) / rbt;
      shpc = t.shPisCofins[faixa] / 100; shici = t.shIcmsIss[faixa] / 100;
      das = R * aliqEf;
      forcado = rbt > P.sublimite ? 1 : 0;
      optReg = (inp.opcao === "Regime regular (híbrido)" || forcado) ? 1 : 0;
    }
    const contribPf = reg === "Autônomo (Pessoa Física)" && R * 12 > P.limitePf ? 1 : 0;
    const regOld = (reg === "Lucro Presumido" || reg === "Lucro Real" || reg === "Autônomo (Pessoa Física)" || forcado) ? 1 : 0;

    const Rst = R * pst;
    const icmsLiq = Math.max(0, (R - Rst) * icmsRate - Cb * (1 - pst) * icmsRate * P.credIcms) + Rst * icmsRate;
    const icms = regOld * fICMS * icmsLiq * y.res;
    const iss = regOld * fISS * R * issRate * y.res;
    const ipi = regOld * R * ipiRate * y.ipi;
    let pcv = 0;
    if (reg === "Lucro Presumido") pcv = P.pcLp * R;
    else if (reg === "Lucro Real") pcv = P.pcLr * Math.max(0, R - Cb - Cs * P.credServAntes);
    const pc = pcv * y.pc;

    let dasOut = 0;
    if (reg === "Simples Nacional") {
      dasOut = optReg ? das * (1 - (1 - y.pc) * shpc - (1 - y.res) * shici) : das;
    } else if (reg === "MEI") {
      const m = data.mei[yk(year)];
      const t = inp.tipoMei ?? "Serviços";
      const fi = (t === "Comércio/Indústria" || t === "Comércio e serviços") ? 1 : 0;
      const fs = (t === "Serviços" || t === "Comércio e serviços") ? 1 : 0;
      dasOut = P.inssMei + m.icms * fi + m.iss * fs + m.cbs + m.ibs;
    }

    const yr = typeof year === "number" ? year : 0;
    let flag = 0;
    if (yr >= 2027) {
      if (reg === "Lucro Presumido" || reg === "Lucro Real") flag = 1;
      else if (reg === "Simples Nacional") flag = optReg;
      else if (reg === "Autônomo (Pessoa Física)") flag = contribPf;
    }
    const deb = flag * R * taxRate;
    const cred = flag * (Cb + Cs * P.credServDepois) * (a / (1 + a)) * keep * credFator;
    const liq = deb - cred;
    const cbs = a ? liq * y.cbs / a : 0;
    const ibs = liq - cbs;
    const total = icms + iss + ipi + pc + dasOut + liq + irpjCsll;
    return { icms, iss, ipi, pc, das: dasOut, ibscbs: liq, cbs, ibs, irpjCsll, total, pct: R ? total / R : 0, deb, cred, taxRate, aplic, a, dasBase: das };
  }

  /** Linha do tempo HOJE → 2033 (alimenta o gráfico principal). */
  function timeline(inp: CalcInput) {
    return (data.years as Ano[]).map(y => ({ ano: y, ...calc(inp, y) }));
  }

  // ------------------------------------------------------------------ SPLIT PAYMENT
  interface SplitInput {
    R: number; C: number; tratamento: string; ano: Ano;
    prazoRecHoje: number; diasCredito: number; taxaMes: number; crPersonalizado: number;
    mix: { meio: string; pct: number; prazo: number; split: boolean }[];
  }
  function split(inp: SplitInput) {
    const y = yearParams(inp.ano);
    const yr = typeof inp.ano === "number" ? inp.ano : 0;
    const t = treatment(inp.tratamento);
    const ae = y.a * (1 - t.reduction);
    const tax = yr < 2027 ? 0 : ae / (1 + ae);
    const deb = inp.R * tax;
    const cred = yr < 2027 ? 0 : inp.C * (y.a / (1 + y.a)) * (t.keepCredit ? 1 : 0);
    const linhas = inp.mix.map(m => {
      const venda = inp.R * m.pct;
      const debito = venda * tax;
      const retido = m.split ? debito : 0;
      const capital = retido * (inp.prazoRecHoje - m.prazo) / 30;
      return { ...m, venda, debito, retido, capital };
    });
    const ret = linhas.reduce((a, l) => a + l.retido, 0);
    const cgBase = linhas.reduce((a, l) => a + l.capital, 0);
    const modelo = (cr: number | null) => {
      if (cr === null) return { cr: null, retencao: 0, fator: 0, capitalGiro: 0, custoMes: 0, custoAno: 0, pctFat: 0 };
      const fator = ret === 0 ? 1 : 1 - cr * Math.min(1, cred / ret);
      const retencao = ret * fator;
      const cg = yr < 2027 ? 0 : fator * cgBase + (1 - cr) * (deb === 0 ? 0 : ret / deb) * cred * inp.diasCredito / 30;
      const custoMes = cg * inp.taxaMes;
      const custoAno = custoMes * 12;
      return { cr, retencao, fator, capitalGiro: cg, custoMes, custoAno, pctFat: inp.R === 0 ? 0 : custoAno / (inp.R * 12) };
    };
    return {
      tax, deb, cred, liquido: deb - cred, linhas, retTotal: ret, capitalBase: cgBase,
      mixTotal: inp.mix.reduce((a, m) => a + m.pct, 0),
      modelos: { bruta: modelo(0), liquida: modelo(1), semRetencao: modelo(null), personalizado: modelo(inp.crPersonalizado) },
    };
  }

  // ------------------------------------------------------------------ PLANEJAMENTO TRIBUTÁRIO
  interface PlanInput {
    setor: string; R: number; Cb: number; Cs: number; folha: number; ipi: number; margem: number; rbt12: number;
    fatorR: boolean; anexo: Anexo; tipoMei: TipoMei; ano: Ano;
  }
  type RegimeKey = "SD" | "SH" | "LP" | "LR" | "MEI";
  function plan(inp: PlanInput) {
    const fator = inp.rbt12 === 0 ? 0 : inp.folha * 12 / inp.rbt12;
    const anexo: Anexo = inp.fatorR ? (fator >= FATOR_R_MINIMO ? "III" : "V") : inp.anexo;
    const enc = inp.folha * P.encargos;
    const base = { setor: inp.setor, R: inp.R, Cb: inp.Cb, Cs: inp.Cs, ipi: inp.ipi, margem: inp.margem, rbt12: inp.rbt12, anexo, tipoMei: inp.tipoMei };
    const defs: { key: RegimeKey; nome: string; regime: Regime; opcao: OpcaoSimples; avail: boolean; comEnc: boolean }[] = [
      { key: "SD", nome: "Simples Nacional (DAS)", regime: "Simples Nacional", opcao: "Dentro do DAS", avail: inp.rbt12 <= P.limiteSimples, comEnc: anexo === "IV" },
      { key: "SH", nome: "Simples Nacional (regime regular)", regime: "Simples Nacional", opcao: "Regime regular (híbrido)", avail: inp.rbt12 <= P.limiteSimples, comEnc: anexo === "IV" },
      { key: "LP", nome: "Lucro Presumido", regime: "Lucro Presumido", opcao: "Dentro do DAS", avail: inp.R * 12 <= P.limiteLucroPresumido, comEnc: true },
      { key: "LR", nome: "Lucro Real", regime: "Lucro Real", opcao: "Dentro do DAS", avail: true, comEnc: true },
      { key: "MEI", nome: "MEI", regime: "MEI", opcao: "Dentro do DAS", avail: inp.rbt12 <= P.limiteMei && inp.R * 12 <= P.limiteMei, comEnc: false },
    ];
    const rows = defs.map(d => {
      const ci = { ...base, regime: d.regime, opcao: d.opcao } as CalcInput;
      const hoje = calc(ci, "HOJE"), ano = calc(ci, inp.ano);
      const e = d.comEnc ? enc : 0;
      const totalHoje = hoje.total + e, totalAno = ano.total + e;
      return { key: d.key, nome: d.nome, disponivel: d.avail, totalHoje, totalAno, delta: totalAno - totalHoje, deltaPct: totalHoje === 0 ? 0 : (totalAno - totalHoje) / totalHoje, carga: inp.R ? totalAno / inp.R : 0, detalheAno: ano, detalheHoje: hoje };
    });
    const ranking = rows.filter(r => r.disponivel).sort((a, b) => a.totalAno - b.totalAno);
    // Bloco Fator R: vale a pena aumentar a folha para migrar do Anexo V ao III?
    const folhaNecessaria = FATOR_R_MINIMO * inp.rbt12 / 12;
    const aumentoFolha = Math.max(0, folhaNecessaria - inp.folha);
    const dasMensal = (an: Anexo) => {
      const sp = simplesPar(inp.rbt12, an);
      return inp.R * sp.aliqEf;
    };
    const dasV = dasMensal("V"), dasIII = dasMensal("III");
    const economiaDas = Math.max(0, dasV - dasIII);
    const fatorRBloco = {
      aplicavel: inp.fatorR, fatorAtual: fator, folhaNecessaria, aumentoFolha, dasAnexoV: dasV, dasAnexoIII: dasIII,
      economiaDas, saldo: economiaDas - aumentoFolha, jaNoAnexoIII: fator >= FATOR_R_MINIMO,
    };
    return { anexo, fatorR: fator, encargos: enc, rows, ranking, melhor: ranking[0] ?? null, fatorRBloco };
  }

  // ------------------------------------------------------------------ COMPARADOR ITEM A ITEM
  interface CompareConfig { regime: "Lucro Presumido" | "Lucro Real" | "Simples Nacional"; opcao: OpcaoSimples; rbt12: number; anexo: Anexo; ano: Exclude<Ano, "HOJE"> }
  interface CompareItem {
    nome: string; tipo: "Produto" | "Serviço"; tratamento: string; preco: number; custo: number; qtd: number;
    tributoAtual: "ICMS" | "ISS" | "Nenhum"; aliqAtual: number; ipi: number;
  }
  function simplesPar(rbt: number, anexo: Anexo) {
    let faixa = 0;
    data.faixasInf.forEach((lo, i) => { if (rbt >= lo) faixa = i; });
    const t = data.simples[anexo];
    return { aliqEf: rbt === 0 ? 0 : (rbt * t.aliq[faixa] / 100 - t.pd[faixa]) / rbt, shpc: t.shPisCofins[faixa] / 100, shici: t.shIcmsIss[faixa] / 100 };
  }
  function compare(cfg: CompareConfig, items: CompareItem[]) {
    const y = yearParams(cfg.ano);
    const simp = cfg.regime === "Simples Nacional" ? simplesPar(cfg.rbt12, cfg.anexo) : { aliqEf: 0, shpc: 0, shici: 0 };
    const rows = items.filter(it => it.preco > 0).map(it => {
      const t = treatment(it.tratamento);
      const ared = y.a * (1 - t.reduction);
      const keep = t.keepCredit ? 1 : 0;
      const icmsH = it.tributoAtual === "ICMS" ? Math.max(0, it.preco * it.aliqAtual - it.custo * it.aliqAtual * P.credIcms) : it.tributoAtual === "ISS" ? it.preco * it.aliqAtual : 0;
      const pcH = cfg.regime === "Lucro Presumido" ? P.pcLp * it.preco : cfg.regime === "Lucro Real" ? P.pcLr * Math.max(0, it.preco - it.custo) : 0;
      const ipiH = it.preco * it.ipi;
      const dasH = it.preco * simp.aliqEf;
      const antes = cfg.regime === "Simples Nacional" ? dasH : icmsH + pcH + ipiH;
      const ibsDep = cfg.ano >= 2027 ? it.preco * ared / (1 + ared) - it.custo * (y.a / (1 + y.a)) * keep : 0;
      const regDep = icmsH * y.res + pcH * y.pc + ipiH * y.ipi + ibsDep;
      const dasDep = cfg.opcao === "Regime regular (híbrido)" ? dasH * (1 - (1 - y.pc) * simp.shpc - (1 - y.res) * simp.shici) + ibsDep : dasH;
      const depois = cfg.regime === "Simples Nacional" ? dasDep : regDep;
      const variacao = depois - antes;
      return { ...it, antes, depois, variacao, variacaoPct: antes === 0 ? 0 : variacao / antes, variacaoMes: variacao * it.qtd,
               cargaAntesPct: it.preco ? antes / it.preco : 0, cargaDepoisPct: it.preco ? depois / it.preco : 0, antesMes: antes * it.qtd, depoisMes: depois * it.qtd };
    });
    const totalAntes = rows.reduce((a, r) => a + r.antesMes, 0), totalDepois = rows.reduce((a, r) => a + r.depoisMes, 0);
    const sorted = [...rows].sort((a, b) => b.variacaoMes - a.variacaoMes);
    return {
      rows, totalAntes, totalDepois, variacaoTotal: totalDepois - totalAntes,
      maioresAumentos: sorted.filter(r => r.variacaoMes > 0.005).slice(0, 10),
      maioresReducoes: [...sorted].reverse().filter(r => r.variacaoMes < -0.005).slice(0, 10),
    };
  }

  // ------------------------------------------------------------------ CLASSIFICAÇÃO
  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  /** Sinônimos populares → palavras que aparecem nos grupos. Mantém a busca útil para quem não conhece o texto da lei. */
  const SINONIMOS: Record<string, string> = {
    advogado: "advocacia", contador: "contabilidade", engenheiro: "engenharia", arquiteto: "arquitetura", veterinario: "veterinaria",
    remedio: "medicamentos", farmacia: "medicamentos", dentista: "saude consultas", medico: "saude consultas", psicologo: "saude consultas",
    escola: "educacao ensino", faculdade: "ensino superior", curso: "ensino profissionalizante", lanchonete: "restaurantes refeicoes", bar: "restaurantes bebidas",
    padaria: "alimentos pao", hotel: "hotelaria hoteis", pousada: "hotelaria", aluguel: "locacao", alugar: "locacao", imovel: "imoveis", casa: "imoveis",
    apartamento: "imoveis", onibus: "transporte coletivo", banco: "financeiro bancos", seguro: "seguradoras", combustivel: "combustiveis",
    software: "demais servicos", saas: "demais servicos", aplicativo: "demais servicos", loja: "demais bens", roupa: "demais bens", celular: "demais bens",
    exportar: "exportacao", fruta: "frutas", verdura: "verduras", legume: "legumes", carne: "carnes", leite: "leite", arroz: "arroz",
    absorvente: "absorventes", cadeira: "cadeiras rodas", semente: "sementes", adubo: "fertilizantes", filme: "audiovisual", jornal: "jornalismo",
  };
  function classify(query: string) {
    const words = norm(query).split(/[^a-z0-9]+/).filter(w => w.length > 2);
    const q = words.flatMap(w => [w, ...(SINONIMOS[w] ? SINONIMOS[w].split(" ") : [])]);
    if (!q.length) return [];
    const ranked = data.groups
      .map(g => {
        const tokens = norm(g.name + " " + g.examples).split(/[^a-z0-9]+/);
        const score = q.reduce((a, w) => a + (tokens.some(t => t.startsWith(w.length > 6 ? w.slice(0, 6) : w)) ? 1 : 0), 0);
        return { g, score };
      })
      .filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score);
    const top = ranked[0]?.score ?? 0;
    return ranked.filter(x => x.score >= top * 0.6).map(x => ({ ...x.g, treatmentInfo: treatment(x.g.treatment) }));
  }

  return { data, params: P, scenario: sc, treatment, sector, yearParams, calc, timeline, split, plan, compare, classify };
}

export type Engine = ReturnType<typeof createEngine>;
