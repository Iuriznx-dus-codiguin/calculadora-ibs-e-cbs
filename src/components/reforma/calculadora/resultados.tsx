import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  CircleDollarSign,
  Equal,
  Landmark,
} from "lucide-react";
import type { CalcResult } from "@/lib/reforma/engine";
import { brl, percent, pontosPercentuais, sinal } from "@/lib/reforma/format";
import type { AnoComparacao, Entrada } from "@/lib/reforma/simulacao";

const QUASE_ZERO = 0.005;

/**
 * Por que IBS e CBS não aparecem à parte no ano. Só é usado quando o motor devolve débito e
 * crédito zerados; o texto explica a regra, não recalcula nada.
 */
function motivoSemIbsCbs(entrada: Entrada, ano: AnoComparacao): string {
  if (ano < 2027)
    return "Em 2026 o IBS e a CBS são de teste: aparecem na nota, mas não aumentam o imposto a pagar.";
  switch (entrada.regime) {
    case "MEI":
      return "No MEI, IBS e CBS vêm embutidos no valor fixo do DAS.";
    case "Simples Nacional":
      return "Recolhendo dentro do DAS, IBS e CBS já estão no valor do DAS.";
    case "Autônomo (Pessoa Física)":
      return "Abaixo do limite anual, o autônomo não recolhe IBS e CBS.";
    default:
      return "Sem faturamento, não há IBS e CBS a recolher.";
  }
}

interface Props {
  hoje: CalcResult;
  noAno: CalcResult;
  ano: AnoComparacao;
  entrada: Entrada;
}

export function CartoesResultado({ hoje, noAno, ano, entrada }: Props) {
  const diferenca = noAno.total - hoje.total;
  const direcao = diferenca > QUASE_ZERO ? "sobe" : diferenca < -QUASE_ZERO ? "cai" : "igual";
  const IconeDiferenca =
    direcao === "sobe" ? ArrowUpRight : direcao === "cai" ? ArrowDownRight : Equal;
  const semIbsCbs = Math.abs(noAno.deb) < QUASE_ZERO && Math.abs(noAno.cred) < QUASE_ZERO;

  return (
    <div className="result-grid result-grid-4">
      <article className="result-card">
        <div className="result-card-label">
          <h3>Carga hoje</h3>
          <CircleDollarSign size={18} aria-hidden="true" />
        </div>
        <strong>{brl(hoje.total)}</strong>
        <div className="result-card-bottom">
          <span>Carga efetiva</span>
          <b>{percent(hoje.pct)}</b>
        </div>
      </article>

      <article className="result-card result-featured">
        <div className="result-card-label">
          <h3>Carga em {ano}</h3>
          <CalendarDays size={18} aria-hidden="true" />
        </div>
        <strong>{brl(noAno.total)}</strong>
        <div className="result-card-bottom">
          <span>Carga efetiva</span>
          <b>{percent(noAno.pct)}</b>
        </div>
      </article>

      <article className={`result-card result-variation is-${direcao}`}>
        <div className="result-card-label">
          <h3>Diferença mensal</h3>
          <IconeDiferenca size={18} aria-hidden="true" />
        </div>
        <strong>
          {sinal(diferenca)}
          {brl(diferenca)}
        </strong>
        <div className="result-card-bottom">
          <span>
            {direcao === "sobe"
              ? "Imposto sobe"
              : direcao === "cai"
                ? "Imposto cai"
                : "Sem mudança"}
          </span>
          <b>{pontosPercentuais(noAno.pct - hoje.pct)}</b>
        </div>
      </article>

      <article className="result-card">
        <div className="result-card-label">
          <h3>IBS e CBS líquidos em {ano}</h3>
          <Landmark size={18} aria-hidden="true" />
        </div>
        <strong>{brl(noAno.ibscbs)}</strong>
        {semIbsCbs ? (
          <p className="result-card-note">{motivoSemIbsCbs(entrada, ano)}</p>
        ) : (
          <dl className="result-card-split">
            <div>
              <dt>CBS</dt>
              <dd>{brl(noAno.cbs)}</dd>
            </div>
            <div>
              <dt>IBS</dt>
              <dd>{brl(noAno.ibs)}</dd>
            </div>
            <div className="result-card-split-wide">
              <dt>Débito menos crédito</dt>
              <dd>
                {brl(noAno.deb)} − {brl(noAno.cred)}
              </dd>
            </div>
          </dl>
        )}
      </article>
    </div>
  );
}
