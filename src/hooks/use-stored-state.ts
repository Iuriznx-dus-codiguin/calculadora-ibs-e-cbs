import { useCallback, useEffect, useRef, useState } from "react";
import type { Store, StorageError } from "@/lib/reforma/storage";
import { garantirMigracao } from "@/lib/reforma/stores";

export interface StoredState<T> {
  value: T;
  /** Atualiza o valor; a gravação no navegador acontece logo em seguida. */
  setValue: (next: T | ((previous: T) => T)) => void;
  /** false até a primeira leitura no navegador (no servidor fica sempre false). */
  ready: boolean;
  /** Último erro de leitura ou gravação, ou null. */
  error: StorageError | null;
  /** true quando há um valor salvo no navegador (lido ou gravado nesta visita). */
  salvo: boolean;
}

/**
 * Estado React ligado a uma chave "rf:v1:...". Lê só no navegador (seguro para SSR), valida com o
 * esquema da store, grava apenas quando o usuário muda o valor e acompanha mudanças feitas em
 * outras abas.
 */
export function useStoredState<T>(store: Store<T>): StoredState<T> {
  const [value, setValueState] = useState<T>(() => store.fallback());
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<StorageError | null>(null);
  const [salvo, setSalvo] = useState(false);
  const dirty = useRef(false);

  useEffect(() => {
    garantirMigracao();
    const result = store.read();
    if (result.ok) {
      if (result.value !== null) {
        setValueState(result.value);
        setSalvo(true);
      }
    } else {
      setError(result.error);
    }
    setReady(true);
    const onStorage = (event: StorageEvent) => {
      if (event.key !== store.key) return;
      const next = store.read();
      if (next.ok) {
        setValueState(next.value ?? store.fallback());
        setSalvo(next.value !== null);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [store]);

  useEffect(() => {
    if (!ready || !dirty.current) return;
    dirty.current = false;
    const result = store.write(value);
    setError(result.ok ? null : result.error);
    if (result.ok) setSalvo(true);
  }, [value, ready, store]);

  const setValue = useCallback((next: T | ((previous: T) => T)) => {
    dirty.current = true;
    setValueState((previous) =>
      typeof next === "function" ? (next as (previous: T) => T)(previous) : next,
    );
  }, []);

  return { value, setValue, ready, error, salvo };
}
