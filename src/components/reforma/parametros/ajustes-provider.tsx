import { createContext, useContext, type ReactNode } from "react";
import { useStoredState } from "@/hooks/use-stored-state";
import { AJUSTES_PADRAO, type Ajustes } from "@/lib/reforma/ajustes";
import type { StorageError } from "@/lib/reforma/storage";
import { ajustesStore } from "@/lib/reforma/stores";

interface AjustesState {
  ajustes: Ajustes;
  setAjustes: (next: Ajustes | ((previous: Ajustes) => Ajustes)) => void;
  restaurarPadrao: () => void;
  ready: boolean;
  error: StorageError | null;
}

const AjustesContext = createContext<AjustesState | null>(null);

/** Cenário e parâmetros escolhidos pelo usuário, compartilhados entre Calculadora e Parâmetros. */
export function AjustesProvider({ children }: { children: ReactNode }) {
  const { value, setValue, ready, error } = useStoredState(ajustesStore);
  return (
    <AjustesContext.Provider
      value={{
        ajustes: value,
        setAjustes: setValue,
        restaurarPadrao: () => setValue(structuredClone(AJUSTES_PADRAO)),
        ready,
        error,
      }}
    >
      {children}
    </AjustesContext.Provider>
  );
}

export function useAjustes() {
  const context = useContext(AjustesContext);
  if (!context) throw new Error("Os ajustes precisam do provedor da aplicação.");
  return context;
}
