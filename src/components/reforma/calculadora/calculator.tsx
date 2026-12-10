import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Calculator as CalculatorIcon,
  ChevronDown,
  Info,
  CalendarDays,
  ShieldCheck,
  CircleDollarSign,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEngine, reformaData } from "@/hooks/use-engine";
import { type CalcInput, type Ano } from "@/lib/reforma/engine";
import { brl, percent, educationalNotice } from "@/lib/reforma/format";
import { readSaved, writeSaved } from "@/lib/reforma/storage";
import { canUseCore } from "@/config/products";
import { useAccess } from "@/components/reforma/acesso/access-provider";
import { AccessForm } from "@/components/reforma/acesso/access-screen";
const initial: CalcInput = {
  regime: "Lucro Presumido",
  setor: "Serviços em geral",
  R: 100000,
  Cb: 5000,
  Cs: 15000,
  rbt12: 1200000,
  anexo: "III",
  opcao: "Dentro do DAS",
  tipoMei: "Serviços",
  margem: 0.1,
};
function SelectField({
  label,
  id,
  value,
  onChange,
  options,
}: {
  label: string;
  id: string;
  value: string | number;
  onChange: (value: string) => void;
  options: { label: string; value: string | number }[];
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="select-wrap">
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown size={15} />
      </div>
    </div>
  );
}
function MoneyField({
  label,
  id,
  value,
  onChange,
}: {
  label: string;
  id: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const [text, setText] = useState(
    new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
      value,
    ),
  );
  useEffect(
    () =>
      setText(
        new Intl.NumberFormat("pt-BR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(value),
      ),
    [value],
  );
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="money-field">
        <span>R$</span>
        <Input
          id={id}
          inputMode="decimal"
          value={text}
          onChange={(e) => setText(e.target.value.replace(/[^\d.,]/g, ""))}
          onBlur={() => {
            const parsed = Number(text.replace(/\./g, "").replace(",", "."));
            onChange(Number.isFinite(parsed) ? Math.max(0, parsed) : 0);
            setText(
              new Intl.NumberFormat("pt-BR", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              }).format(Number.isFinite(parsed) ? Math.max(0, parsed) : 0),
            );
          }}
        />
      </div>
    </div>
  );
}
export function Calculator() {
  const { products } = useAccess();
  const [input, setInput] = useState<CalcInput>(initial);
  const [year, setYear] = useState<Ano>(2033);
  const [scenario, setScenario] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [custom, setCustom] = useState({ cbs2728: 0.105, cbs2933: 0.088, ibsRef: 0.177 });
  useEffect(() => {
    const stored = readSaved("calculator");
    if (
      stored &&
      typeof stored === "object" &&
      "input" in stored &&
      stored.input &&
      typeof stored.input === "object"
    ) {
      const saved = stored.input as Record<string, unknown>;
      const next = { ...initial };
      if ("regime" in saved && reformaData.regimes.some((regime) => regime === saved["regime"]))
        next.regime = saved["regime"] as CalcInput["regime"];
      if ("setor" in saved && reformaData.sectors.some((sector) => sector.name === saved["setor"]))
        next.setor = String(saved["setor"]);
      for (const key of ["R", "Cb", "Cs", "rbt12", "margem"] as const) {
        const value = saved[key];
        if (typeof value === "number" && Number.isFinite(value) && value >= 0) next[key] = value;
      }
      const anexo = reformaData.anexos.find((value) => value === saved["anexo"]);
      const opcao = reformaData.opcoesSimples.find((value) => value === saved["opcao"]);
      const tipoMei = reformaData.tiposMei.find((value) => value === saved["tipoMei"]);
      if (anexo) next.anexo = anexo;
      if (opcao) next.opcao = opcao;
      if (tipoMei) next.tipoMei = tipoMei;
      setInput(next);
      if ("year" in stored && reformaData.years.includes(stored.year as Ano))
        setYear(stored.year as Ano);
      if (
        "scenario" in stored &&
        typeof stored.scenario === "number" &&
        reformaData.scenarios[stored.scenario]
      )
        setScenario(stored.scenario);
      if ("custom" in stored && stored.custom && typeof stored.custom === "object") {
        const c = stored.custom;
        if (
          "cbs2728" in c &&
          "cbs2933" in c &&
          "ibsRef" in c &&
          typeof c.cbs2728 === "number" &&
          typeof c.cbs2933 === "number" &&
          typeof c.ibsRef === "number" &&
          [c.cbs2728, c.cbs2933, c.ibsRef].every((v) => Number.isFinite(v) && v >= 0 && v <= 1)
        )
          setCustom({ cbs2728: c.cbs2728, cbs2933: c.cbs2933, ibsRef: c.ibsRef });
      }
    }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) setSaveFailed(!writeSaved("calculator", { input, year, scenario, custom }));
  }, [input, year, scenario, custom, loaded]);
  const engine = useEngine({
    scenarioIndex: scenario,
    ...(scenario === 3 ? { customScenario: custom } : {}),
  });
  const today = useMemo(() => engine.calc(input, "HOJE"), [engine, input]);
  const result = useMemo(() => engine.calc(input, year), [engine, input, year]);
  const timeline = useMemo(() => engine.timeline(input), [engine, input]);
  const delta = result.total - today.total;
  const deltaPct = today.total === 0 ? 0 : delta / today.total;
  const update = <K extends keyof CalcInput>(key: K, value: CalcInput[K]) =>
    setInput((previous) => ({ ...previous, [key]: value }));
  if (!canUseCore(products))
    return (
      <>
        <div className="page-heading">
          <h1>Calculadora</h1>
        </div>
        <div className="construction-state">
          <ShieldCheck size={32} />
          <h2>Acesso não incluído</h2>
          <AccessForm additional />
        </div>
      </>
    );
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">SEU CENÁRIO TRIBUTÁRIO</div>
          <h1>
            Calculadora <span>IBS e CBS</span>
          </h1>
          <p>Compare a carga atual com os anos da reforma tributária.</p>
        </div>
        <span className="reference-date">
          <CalendarDays size={15} /> Referência: 09/12/2026
        </span>
      </div>
      <section className="calculator-input">
        <div className="section-heading">
          <span className="section-icon">
            <CalculatorIcon size={18} />
          </span>
          <h2>Dados da simulação</h2>
          <span className="section-caption">Valores mensais</span>
        </div>
        <div className="field regime-field">
          <label>Regime tributário</label>
          <div className="regime-chips" role="group" aria-label="Regime tributário">
            {reformaData.regimes.map((regime) => (
              <Button
                key={regime}
                variant="regime"
                aria-pressed={input.regime === regime}
                onClick={() => update("regime", regime)}
              >
                {regime === "Autônomo (Pessoa Física)" ? "Autônomo (PF)" : regime}
              </Button>
            ))}
          </div>
        </div>
        <div className="input-grid">
          <SelectField
            id="sector"
            label="Setor de atividade"
            value={input.setor}
            onChange={(value) => update("setor", value)}
            options={reformaData.sectors.map((sector) => ({
              value: sector.name,
              label: sector.name,
            }))}
          />
          <MoneyField
            id="revenue"
            label="Faturamento mensal"
            value={input.R}
            onChange={(value) => update("R", value)}
          />
          <MoneyField
            id="goods"
            label="Compras de bens com crédito"
            value={input.Cb}
            onChange={(value) => update("Cb", value)}
          />
          <MoneyField
            id="services"
            label="Compras de serviços com crédito"
            value={input.Cs}
            onChange={(value) => update("Cs", value)}
          />
        </div>
        {input.regime === "Simples Nacional" && (
          <div className="extra-grid">
            <MoneyField
              id="rbt12"
              label="Receita bruta em 12 meses"
              value={input.rbt12 ?? 0}
              onChange={(value) => update("rbt12", value)}
            />
            <SelectField
              id="anexo"
              label="Anexo do Simples"
              value={input.anexo ?? "III"}
              onChange={(value) => update("anexo", value as CalcInput["anexo"])}
              options={reformaData.anexos.map((value) => ({ value, label: `Anexo ${value}` }))}
            />
            <SelectField
              id="opcao"
              label="Opção do Simples"
              value={input.opcao ?? "Dentro do DAS"}
              onChange={(value) => update("opcao", value as CalcInput["opcao"])}
              options={reformaData.opcoesSimples.map((value) => ({ value, label: value }))}
            />
          </div>
        )}
        {input.regime === "MEI" && (
          <SelectField
            id="mei"
            label="Atividade do MEI"
            value={input.tipoMei ?? "Serviços"}
            onChange={(value) => update("tipoMei", value as CalcInput["tipoMei"])}
            options={reformaData.tiposMei.map((value) => ({ value, label: value }))}
          />
        )}
        {input.regime === "Lucro Real" && (
          <div className="field">
            <label htmlFor="margin">Margem de lucro (%)</label>
            <Input
              id="margin"
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={(input.margem ?? 0.1) * 100}
              onChange={(e) =>
                update("margem", Math.min(100, Math.max(0, Number(e.target.value))) / 100)
              }
            />
          </div>
        )}
        <div className="scenario-grid">
          <SelectField
            id="year"
            label="Ano de comparação"
            value={year}
            onChange={(value) => setYear(value === "HOJE" ? "HOJE" : (Number(value) as Ano))}
            options={reformaData.years.map((value) => ({
              value,
              label: value === "HOJE" ? "Hoje" : String(value),
            }))}
          />
          <SelectField
            id="scenario"
            label="Cenário de referência"
            value={scenario}
            onChange={(value) => setScenario(Number(value))}
            options={reformaData.scenarios.map((item, index) => ({
              value: index,
              label: index === 3 ? "Personalizado" : item.name,
            }))}
          />
        </div>
        {scenario === 3 && (
          <div className="extra-grid">
            {(["cbs2728", "cbs2933", "ibsRef"] as const).map((key) => (
              <div className="field" key={key}>
                <label htmlFor={key}>
                  {key === "cbs2728"
                    ? "CBS 2027–2028 (%)"
                    : key === "cbs2933"
                      ? "CBS 2029–2033 (%)"
                      : "IBS de referência (%)"}
                </label>
                <Input
                  id={key}
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={custom[key] * 100}
                  onChange={(e) =>
                    setCustom((previous) => ({
                      ...previous,
                      [key]: Math.min(100, Math.max(0, Number(e.target.value))) / 100,
                    }))
                  }
                />
              </div>
            ))}
          </div>
        )}
        <div className="scenario-note">
          <Info size={16} />
          <p>
            {scenario === 3
              ? "Cenário personalizado com as alíquotas informadas."
              : engine.scenario.note}
          </p>
        </div>
      </section>
      {saveFailed && (
        <p className="storage-warning" role="status">
          Não foi possível salvar a simulação neste navegador.
        </p>
      )}
      <section className="results-section" aria-label="Resultado da simulação" aria-live="polite">
        <div className="results-heading">
          <h2>Resultado da simulação</h2>
          <span>Mensal · {year === "HOJE" ? "Hoje" : year}</span>
        </div>
        <div className="result-grid">
          <article className="result-card">
            <div className="result-card-label">
              <span>IMPOSTO HOJE</span>
              <CircleDollarSign size={18} />
            </div>
            <strong>{brl(today.total)}</strong>
            <div className="result-card-bottom">
              <span>Carga efetiva</span>
              <b>{percent(today.pct)}</b>
            </div>
          </article>
          <article className="result-card result-featured">
            <div className="result-card-label">
              <span>IMPOSTO EM {year === "HOJE" ? "HOJE" : year}</span>
              <CalendarDays size={18} />
            </div>
            <strong>{brl(result.total)}</strong>
            <div className="result-card-bottom">
              <span>Carga efetiva</span>
              <b>{percent(result.pct)}</b>
            </div>
          </article>
          <article
            className={`result-card result-variation ${delta > 0 ? "increased" : delta < 0 ? "decreased" : "unchanged"}`}
          >
            <div className="result-card-label">
              <span>VARIAÇÃO MENSAL</span>
              {delta < 0 ? <ArrowDownRight size={18} /> : <ArrowUpRight size={18} />}
            </div>
            <strong>
              {delta > 0 ? "+" : ""}
              {brl(delta)}
            </strong>
            <div className="result-card-bottom">
              <span>{delta > 0 ? "Aumento de" : delta < 0 ? "Redução de" : "Sem alteração"}</span>
              <b>
                {delta > 0 ? "+" : ""}
                {percent(deltaPct)}
              </b>
            </div>
          </article>
        </div>
      </section>
      <section className="timeline-section">
        <div className="results-heading">
          <h2>Evolução ano a ano</h2>
          <span>Hoje → 2033</span>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Ano</th>
                <th>Tributos atuais¹</th>
                <th>CBS + IBS</th>
                <th>IRPJ + CSLL</th>
                <th>Total mensal</th>
                <th>Carga efetiva</th>
              </tr>
            </thead>
            <tbody>
              {timeline.map((row) => (
                <tr key={row.ano} className={row.ano === year ? "selected-year" : ""}>
                  <th>
                    {row.ano === "HOJE" ? "Hoje" : row.ano}
                    {row.ano === year && <span className="selected-label">Selecionado</span>}
                  </th>
                  <td>{brl(row.icms + row.iss + row.ipi + row.pc + row.das)}</td>
                  <td>{brl(row.ibscbs)}</td>
                  <td>{brl(row.irpjCsll)}</td>
                  <td className="table-total">{brl(row.total)}</td>
                  <td>{percent(row.pct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="table-note">¹ ICMS, ISS, IPI, PIS/Cofins e DAS, conforme o regime.</p>
      </section>
      <div className="educational-notice">
        <ShieldCheck size={19} />
        <p>{educationalNotice}</p>
      </div>
    </>
  );
}
