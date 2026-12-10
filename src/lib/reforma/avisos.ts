/**
 * Avisos de elegibilidade mostrados junto aos campos da Calculadora. Só comparam as entradas com
 * os limites dos parâmetros em uso (engine.params); não calculam imposto.
 */
import type { RFData } from "./engine";
import { brl } from "./format";
import type { Entrada } from "./simulacao";

export interface AvisoElegibilidade {
  id: "simples-sublimite" | "simples-limite" | "mei-limite" | "presumido-limite" | "autonomo-ibs";
  nivel: "alerta" | "info";
  /** Campo ao qual o aviso se refere (para aria-describedby). */
  campo: "rbt12" | "R";
  texto: string;
}

const reais = (valor: number) => brl(valor).replace(/,00$/, "");

export function avisosDeElegibilidade(
  entrada: Pick<Entrada, "regime" | "R" | "rbt12">,
  params: RFData["params"],
): AvisoElegibilidade[] {
  const anual = entrada.R * 12;
  const avisos: AvisoElegibilidade[] = [];
  switch (entrada.regime) {
    case "Simples Nacional":
      if (entrada.rbt12 > params.limiteSimples)
        avisos.push({
          id: "simples-limite",
          nivel: "alerta",
          campo: "rbt12",
          texto: `Com receita de 12 meses acima de ${reais(params.limiteSimples)}, a empresa não pode ficar no Simples Nacional. Simule o Lucro Presumido ou o Real.`,
        });
      else if (entrada.rbt12 > params.sublimite)
        avisos.push({
          id: "simples-sublimite",
          nivel: "alerta",
          campo: "rbt12",
          texto: `Acima de ${reais(params.sublimite)} (sublimite), ICMS e ISS são recolhidos por fora do DAS, pelas regras normais. O resultado já considera isso.`,
        });
      break;
    case "MEI":
      if (anual > params.limiteMei)
        avisos.push({
          id: "mei-limite",
          nivel: "alerta",
          campo: "R",
          texto: `Faturamento anual de ${reais(anual)} passa do limite do MEI (${reais(params.limiteMei)}). Acima dele é preciso migrar para o Simples Nacional.`,
        });
      break;
    case "Lucro Presumido":
      if (anual > params.limiteLucroPresumido)
        avisos.push({
          id: "presumido-limite",
          nivel: "alerta",
          campo: "R",
          texto: `Faturamento anual de ${reais(anual)} passa do limite do Lucro Presumido (${reais(params.limiteLucroPresumido)}): a empresa fica obrigada ao Lucro Real.`,
        });
      break;
    case "Autônomo (Pessoa Física)":
      if (anual > params.limitePf)
        avisos.push({
          id: "autonomo-ibs",
          nivel: "info",
          campo: "R",
          texto: `Com faturamento anual acima de ${reais(params.limitePf)}, o autônomo passa a recolher IBS e CBS a partir de 2027.`,
        });
      break;
    case "Lucro Real":
      break;
  }
  return avisos;
}
