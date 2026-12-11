import { BookOpen, ChevronDown } from "lucide-react";
import type { CalcInput, CalcResult, Engine, Sector } from "@/lib/reforma/engine";
import { brl, percent } from "@/lib/reforma/format";
import type { AnoComparacao } from "@/lib/reforma/simulacao";

const QUASE_ZERO = 0.005;

/** Quanto do tributo de hoje ainda existe no ano (fator 0–1 do rfData). */
function rotuloFase(fator: number) {
  if (fator >= 1) return "cobrado integralmente";
  if (fator <= 0) return "extinto";
  return `${percent(fator, 0)} do valor de hoje`;
}

interface Props {
  engine: Engine;
  ano: AnoComparacao;
  input: CalcInput;
  resultado: CalcResult;
  setor: Sector | undefined;
  nomeCenario: string;
  rotuloVersao: string;
}

/**
 * Passo a passo do resultado do ano escolhido. Todos os números exibidos vêm do motor
 * (engine.yearParams e engine.calc) ou das entradas; a tela não refaz nenhuma conta.
 */
export function ComoCalculamos({
  engine,
  ano,
  input,
  resultado: r,
  setor,
  nomeCenario,
  rotuloVersao,
}: Props) {
  const y = engine.yearParams(ano);
  const tratamento = input.mix?.length
    ? input.mix.map((m) => `${percent(m.pct, 0)} em ${m.tratamento}`).join(", ")
    : (setor?.treatment ?? "tratamento do setor");
  const cobraIbsCbs = Math.abs(r.deb) >= QUASE_ZERO || Math.abs(r.cred) >= QUASE_ZERO;
  const atuais = [
    { rotulo: "ICMS", valor: r.icms },
    { rotulo: "ISS", valor: r.iss },
    { rotulo: "IPI", valor: r.ipi },
    { rotulo: "PIS/Cofins", valor: r.pc },
    { rotulo: "DAS", valor: r.das },
  ].filter((t) => Math.abs(t.valor) >= QUASE_ZERO);

  return (
    <details className="como-calculamos">
      <summary>
        <BookOpen size={18} aria-hidden="true" />
        <span>Como calculamos {ano}</span>
        <ChevronDown size={18} aria-hidden="true" className="como-calculamos-seta" />
      </summary>
      <ol>
        <li>
          <h3>Alíquotas do ano</h3>
          <p>
            Cenário “{nomeCenario}”: CBS de {percent(y.cbs, 2)} e IBS de {percent(y.ibs, 2)},
            somando {percent(y.a, 2)} de referência. Em {ano}, o PIS/Cofins fica {rotuloFase(y.pc)};
            ICMS e ISS, {rotuloFase(y.res)}; o IPI, {rotuloFase(y.ipi)}.
          </p>
        </li>
        <li>
          <h3>Tratamento das vendas</h3>
          <p>
            {tratamento}. A alíquota efetiva aplicada fica em {percent(r.aplic, 2)} sobre o preço
            sem imposto, o que equivale a {percent(r.taxRate, 2)} do faturamento (IBS e CBS são
            cobrados “por fora”, sem imposto sobre imposto).
          </p>
        </li>
        <li>
          <h3>IBS e CBS: débito menos crédito</h3>
          {cobraIbsCbs ? (
            <p>
              Débito sobre o faturamento de {brl(input.R)}: {brl(r.deb)}. Crédito das compras de
              bens ({brl(input.Cb)}) e de serviços ({brl(input.Cs)})
              {input.credFator !== undefined && input.credFator < 1
                ? `, com ${percent(input.credFator, 1)} do crédito aproveitado (Módulo B)`
                : ""}
              : {brl(r.cred)}. Líquido: {brl(r.ibscbs)}, sendo {brl(r.cbs)} de CBS e {brl(r.ibs)} de
              IBS.
            </p>
          ) : (
            <p>Neste ano e regime, IBS e CBS não são cobrados à parte (veja o cartão acima).</p>
          )}
        </li>
        <li>
          <h3>Tributos atuais que continuam</h3>
          <p>
            {atuais.length
              ? atuais.map((t) => `${t.rotulo}: ${brl(t.valor)}`).join("; ") + "."
              : "Nenhum tributo atual neste ano."}
          </p>
        </li>
        {Math.abs(r.irpjCsll) >= QUASE_ZERO && (
          <li>
            <h3>IRPJ e CSLL</h3>
            <p>
              {input.regime === "Lucro Real"
                ? `Sobre o lucro de ${percent(input.margem ?? 0, 1)} do faturamento`
                : `Sobre a base presumida do setor (${percent(setor?.presIrpj ?? 0, 0)} para o IRPJ e ${percent(setor?.presCsll ?? 0, 0)} para a CSLL)`}
              : {brl(r.irpjCsll)}. Não mudam com a reforma do consumo.
            </p>
          </li>
        )}
        <li>
          <h3>Total</h3>
          <p>
            {brl(r.total)} por mês, ou {percent(r.pct)} do faturamento.
          </p>
        </li>
      </ol>
      <p className="como-calculamos-fonte">
        Números do motor de cálculo com os parâmetros {rotuloVersao}. A tela apenas organiza e exibe
        os valores.
      </p>
    </details>
  );
}
