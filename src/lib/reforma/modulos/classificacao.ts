/**
 * Classificação: leva o tratamento de um grupo para o Módulo A (mix de tratamentos) da
 * Calculadora. Não calcula imposto.
 */
import { MAX_LINHAS_MIX, type EstadoCalculadora } from "../simulacao";

export type EfeitoNoMixA = "ativado" | "adicionado" | "ja-existe" | "cheio";

/**
 * - Módulo A desligado (ou sem linhas): liga com o tratamento cobrindo 100% do faturamento.
 *   Linhas antigas de um Módulo A desligado não entravam no cálculo e são substituídas.
 * - Módulo A ligado: acrescenta o tratamento com 0% (o usuário divide o faturamento). Se ele já
 *   estiver no mix, ou o mix estiver cheio, nada muda.
 */
export function comTratamentoNoMixA(
  estado: EstadoCalculadora,
  tratamento: string,
): { estado: EstadoCalculadora; efeito: EfeitoNoMixA } {
  const { avancado } = estado.entrada;
  const comMix = (mixAtivo: boolean, mix: typeof avancado.mix): EstadoCalculadora => ({
    ...estado,
    entrada: { ...estado.entrada, avancado: { ...avancado, mixAtivo, mix } },
  });
  if (!avancado.mixAtivo || avancado.mix.length === 0)
    return { estado: comMix(true, [{ tratamento, pct: 1 }]), efeito: "ativado" };
  if (avancado.mix.some((l) => l.tratamento === tratamento)) return { estado, efeito: "ja-existe" };
  if (avancado.mix.length >= MAX_LINHAS_MIX) return { estado, efeito: "cheio" };
  return {
    estado: comMix(true, [...avancado.mix, { tratamento, pct: 0 }]),
    efeito: "adicionado",
  };
}
