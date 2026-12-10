import { useMemo } from "react";
import { useAccess } from "@/components/reforma/acesso/access-provider";
import { useAjustes } from "@/components/reforma/parametros/ajustes-provider";
import type { VersaoParametros } from "@/data/versoes";
import { paraOverrides, cenarioValido, type Ajustes } from "@/lib/reforma/ajustes";
import { createEngine, type Engine, type RFData } from "@/lib/reforma/engine";
import { dadosBase, dadosDaVersao, versaoMaisRecente } from "@/lib/reforma/versao";

/** Dados do rfData.json original (sem payloads de versão). */
export const reformaData = dadosBase;

export interface MotorMontado {
  engine: Engine;
  /** Dados da versão em uso (rfData.json + payloads até a versão). */
  data: RFData;
  versao: VersaoParametros;
  ajustes: Ajustes;
  /** Índice do cenário efetivamente usado. */
  cenario: number;
}

/** Monta o motor sem React: dados da versão + ajustes do usuário. */
export function montarMotor(versao: VersaoParametros, ajustes: Ajustes): MotorMontado {
  const data = dadosDaVersao(versao.versao);
  return {
    engine: createEngine(data, paraOverrides(ajustes, data)),
    data,
    versao,
    ajustes,
    cenario: cenarioValido(ajustes, data),
  };
}

/**
 * Única porta de entrada do cálculo na interface: rfData + versão de parâmetros vigente para o
 * código ativado + ajustes do usuário (cenário, personalizado, parâmetros federais).
 * `substituir` permite recalcular uma simulação salva com os ajustes dela.
 */
export function useEngine(substituir?: { ajustes?: Ajustes }): MotorMontado {
  const { versao } = useAccess();
  const { ajustes } = useAjustes();
  const versaoUsada = versao ?? versaoMaisRecente();
  const ajustesUsados = substituir?.ajustes ?? ajustes;
  return useMemo(() => montarMotor(versaoUsada, ajustesUsados), [versaoUsada, ajustesUsados]);
}
