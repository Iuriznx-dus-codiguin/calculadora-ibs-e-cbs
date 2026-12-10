import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { accessCodes, hashCode, supportsVersion } from "@/config/access";
import { APP_VERSION, type ProductId } from "@/config/products";
import { readSaved, writeSaved } from "@/lib/reforma/storage";
function validCodes(hashes: string[]) {
  return accessCodes.filter(
    (code) => hashes.includes(code.hash) && supportsVersion(code, APP_VERSION),
  );
}
interface AccessState {
  ready: boolean;
  products: ProductId[];
  activate: (code: string) => Promise<void>;
  storageWarning: boolean;
}
const AccessContext = createContext<AccessState | null>(null);
export function AccessProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [hashes, setHashes] = useState<string[]>([]);
  const [storageWarning, setStorageWarning] = useState(false);
  useEffect(() => {
    const stored = readSaved("access");
    if (Array.isArray(stored))
      setHashes(stored.filter((value): value is string => typeof value === "string"));
    setReady(true);
  }, []);
  const products = [...new Set(validCodes(hashes).flatMap((code) => code.produtos))];
  async function activate(input: string) {
    const hash = await hashCode(input);
    const code = accessCodes.find((entry) => entry.hash === hash);
    if (!code) throw new Error("Código não encontrado. Confira o código recebido por e-mail.");
    if (!validCodes([hash]).length)
      throw new Error("Este código não inclui esta versão da calculadora.");
    const next = [...new Set([...hashes, hash])];
    setStorageWarning(!writeSaved("access", next));
    setHashes(next);
  }
  return (
    <AccessContext.Provider value={{ ready, products, activate, storageWarning }}>
      {children}
    </AccessContext.Provider>
  );
}
export function useAccess() {
  const context = useContext(AccessContext);
  if (!context) throw new Error("O acesso precisa do provedor da aplicação.");
  return context;
}
