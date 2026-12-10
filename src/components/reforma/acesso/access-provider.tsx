import { createContext, useContext, useMemo, type ReactNode } from "react";
import {
  codigosAceitos,
  demoPermitido,
  hashCode,
  accessCodes,
  type AccessCode,
} from "@/config/access";
import type { ProductId } from "@/config/products";
import type { VersaoParametros } from "@/data/versoes";
import { useStoredState } from "@/hooks/use-stored-state";
import { acessoStore } from "@/lib/reforma/stores";
import { escolherVersao, versaoMaisRecente, versoesNaoIncluidas } from "@/lib/reforma/versao";

export type ResultadoAtivacao = { status: "ativado" | "ja-ativo"; produtos: ProductId[] };

interface AccessState {
  ready: boolean;
  /** Códigos ativos e aceitos neste ambiente. */
  codigos: AccessCode[];
  products: ProductId[];
  temVitalicio: boolean;
  /** Versão de parâmetros em uso (null sem código ativo). */
  versao: VersaoParametros | null;
  maisRecente: VersaoParametros;
  /** Versões publicadas que o código do usuário não inclui. */
  versoesNovas: VersaoParametros[];
  activate: (code: string) => Promise<ResultadoAtivacao>;
  storageWarning: boolean;
}

const AccessContext = createContext<AccessState | null>(null);

export function AccessProvider({ children }: { children: ReactNode }) {
  const { value, setValue, ready, error } = useStoredState(acessoStore);

  const derived = useMemo(() => {
    const aceitos = codigosAceitos();
    const codigos = aceitos.filter((code) => value.hashes.includes(code.hash));
    const products = [...new Set(codigos.flatMap((code) => code.produtos))];
    const versao = escolherVersao(codigos);
    return {
      codigos,
      products,
      temVitalicio: products.includes("lifetime"),
      versao,
      versoesNovas: versao ? versoesNaoIncluidas(versao) : [],
    };
  }, [value.hashes]);

  async function activate(input: string): Promise<ResultadoAtivacao> {
    if (!input.trim()) throw new Error("Digite o código de acesso.");
    const hash = await hashCode(input);
    const code = accessCodes.find((entry) => entry.hash === hash);
    if (!code) throw new Error("Código não encontrado. Confira o código recebido por e-mail.");
    if (code.demo && !demoPermitido())
      throw new Error("Este código de demonstração não vale no site publicado.");
    if (value.hashes.includes(hash)) return { status: "ja-ativo", produtos: code.produtos };
    setValue((previous) => ({ hashes: [...new Set([...previous.hashes, hash])] }));
    return { status: "ativado", produtos: code.produtos };
  }

  const state: AccessState = {
    ready,
    ...derived,
    maisRecente: versaoMaisRecente(),
    activate,
    storageWarning: error !== null,
  };
  return <AccessContext.Provider value={state}>{children}</AccessContext.Provider>;
}

export function useAccess() {
  const context = useContext(AccessContext);
  if (!context) throw new Error("O acesso precisa do provedor da aplicação.");
  return context;
}
