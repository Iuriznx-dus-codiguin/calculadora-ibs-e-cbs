import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { percent, pontosPercentuais } from "@/lib/reforma/format";
import { somaFechada, somaPercentuais } from "@/lib/reforma/simulacao";

/** Situação de uma soma de percentuais que precisa fechar em 100%, com a diferença em pontos. */
export function SomaPercentual({
  valores,
  rotulo,
  consequencia = "até lá, este ajuste não entra no cálculo.",
}: {
  valores: number[];
  rotulo: string;
  /** O que acontece enquanto a soma não fecha. */
  consequencia?: string;
}) {
  const soma = somaPercentuais(valores);
  if (somaFechada(valores))
    return (
      <p className="calc-soma is-ok" role="status">
        <CheckCircle2 size={16} aria-hidden="true" /> {rotulo}: {percent(soma, 0)}.
      </p>
    );
  return (
    <p className="calc-soma is-erro" role="status">
      <AlertTriangle size={16} aria-hidden="true" />
      {rotulo}: {percent(soma, 1)} ({soma < 1 ? "faltam" : "passou"}{" "}
      {pontosPercentuais(Math.abs(soma - 1)).replace("+", "")}). Ajuste para 100%; {consequencia}
    </p>
  );
}
