import { useMemo } from "react";
import { createEngine, type RFData, type Overrides } from "@/lib/reforma/engine";
import rfData from "@/lib/reforma/rfData.json";
export const reformaData = rfData as unknown as RFData;
export function useEngine(overrides: Overrides = {}) {
  const { scenarioIndex = 0, customScenario, params } = overrides;
  return useMemo(
    () =>
      createEngine(reformaData, {
        scenarioIndex,
        ...(customScenario ? { customScenario } : {}),
        ...(params ? { params } : {}),
      }),
    [scenarioIndex, customScenario, params],
  );
}
