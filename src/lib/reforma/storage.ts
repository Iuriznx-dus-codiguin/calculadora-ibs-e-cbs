/**
 * Armazenamento local tipado do Reforma Fácil.
 *
 * Regras:
 * - Toda chave começa com "rf:" e, a partir da v1, leva a versão do formato: "rf:v1:<nome>".
 * - O localStorage pode não existir (SSR), estar bloqueado (modo privado, política do navegador),
 *   cheio ou conter lixo. Nenhuma dessas situações derruba a aplicação: a leitura devolve o valor
 *   padrão e informa o motivo; a escrita devolve o erro em vez de lançar exceção.
 * - Todo valor lido é validado com zod antes de ser usado.
 * - Nada aqui envia dados pela rede.
 */
import type { z } from "zod";

export const STORAGE_PREFIX = "rf:";
export const STORAGE_VERSION = "v1";

export type StorageErrorKind =
  /** localStorage inexistente (SSR) ou bloqueado pelo navegador. */
  | "indisponivel"
  /** O texto salvo não é JSON válido. */
  | "corrompido"
  /** É JSON, mas não segue o esquema esperado. */
  | "invalido"
  /** O navegador recusou a escrita por falta de espaço. */
  | "cota";

export class StorageError extends Error {
  constructor(
    public readonly kind: StorageErrorKind,
    public readonly key: string,
    cause?: unknown,
  ) {
    super(storageErrorMessage(kind), cause === undefined ? undefined : { cause });
    this.name = "StorageError";
  }
}

export function storageErrorMessage(kind: StorageErrorKind): string {
  switch (kind) {
    case "indisponivel":
      return "O navegador não permite salvar dados neste site (modo privado ou bloqueio de armazenamento).";
    case "corrompido":
      return "Os dados salvos estavam danificados e foram ignorados.";
    case "invalido":
      return "Os dados salvos estavam num formato inesperado e foram ignorados.";
    case "cota":
      return "O espaço de armazenamento do navegador está cheio.";
  }
}

export type StorageResult<T> = { ok: true; value: T } | { ok: false; error: StorageError };

/** Devolve o localStorage, ou null quando ele não existe ou está bloqueado. Nunca lança. */
export function getLocalStorage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    const storage = window.localStorage;
    return storage ?? null;
  } catch {
    return null;
  }
}

/** Monta a chave versionada: storageKey("acesso") === "rf:v1:acesso". */
export function storageKey(name: string, version: string = STORAGE_VERSION): string {
  return `${STORAGE_PREFIX}${version}:${name}`;
}

function isQuotaError(error: unknown): boolean {
  // DOMException nem sempre é instanceof Error (varia entre navegadores e ambientes de teste).
  if (typeof error !== "object" || error === null) return false;
  const { name, message } = error as { name?: unknown; message?: unknown };
  return (
    name === "QuotaExceededError" ||
    name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    (typeof message === "string" && /quota/i.test(message))
  );
}

/** Lê e interpreta o JSON de uma chave completa ("rf:..."). Sem validação de esquema. */
export function readRaw(key: string): StorageResult<unknown> {
  const storage = getLocalStorage();
  if (!storage) return { ok: false, error: new StorageError("indisponivel", key) };
  let text: string | null;
  try {
    text = storage.getItem(key);
  } catch (error) {
    return { ok: false, error: new StorageError("indisponivel", key, error) };
  }
  if (text === null) return { ok: true, value: null };
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch (error) {
    return { ok: false, error: new StorageError("corrompido", key, error) };
  }
}

/** Grava qualquer valor serializável numa chave completa ("rf:..."). */
export function writeRaw(key: string, value: unknown): StorageResult<true> {
  if (!key.startsWith(STORAGE_PREFIX)) throw new Error(`Chave fora do prefixo rf: ${key}`);
  const storage = getLocalStorage();
  if (!storage) return { ok: false, error: new StorageError("indisponivel", key) };
  try {
    storage.setItem(key, JSON.stringify(value));
    return { ok: true, value: true };
  } catch (error) {
    return {
      ok: false,
      error: new StorageError(isQuotaError(error) ? "cota" : "indisponivel", key, error),
    };
  }
}

/** Remove uma chave completa. Devolve false quando o armazenamento está bloqueado. */
export function removeRaw(key: string): boolean {
  const storage = getLocalStorage();
  if (!storage) return false;
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/** Lista as chaves do app (prefixo "rf:") presentes no navegador. */
export function listKeys(): string[] {
  const storage = getLocalStorage();
  if (!storage) return [];
  try {
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith(STORAGE_PREFIX)) keys.push(key);
    }
    return keys.sort();
  } catch {
    return [];
  }
}

/**
 * Evento disparado na própria aba quando um dado é gravado fora do hook que o exibe (abrir uma
 * simulação do histórico, importar um backup). O evento "storage" do navegador só avisa as outras
 * abas.
 */
export const EVENTO_GRAVADO = "rf:gravado";

export function avisarGravacao(key: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<string>(EVENTO_GRAVADO, { detail: key }));
}

export interface StoreDefinition<T> {
  /** Nome curto; vira a chave "rf:v1:<nome>". */
  name: string;
  /** Esquema que valida (e, se preciso, normaliza) o valor lido. */
  schema: z.ZodType<T>;
  /** Valor usado quando não há nada salvo ou o salvo é inválido. */
  fallback: () => T;
}

export interface Store<T> {
  readonly key: string;
  readonly name: string;
  readonly schema: z.ZodType<T>;
  fallback(): T;
  /** Lê e valida. `value` é null quando não há nada salvo. */
  read(): StorageResult<T | null>;
  /** Lê e valida; em qualquer falha devolve o valor padrão. */
  readOrFallback(): T;
  /** Valida e grava. Um valor que não passa no esquema não é gravado. */
  write(value: T): StorageResult<T>;
  remove(): boolean;
}

export function defineStore<T>(definition: StoreDefinition<T>): Store<T> {
  const key = storageKey(definition.name);
  const parse = (raw: unknown): StorageResult<T> => {
    const parsed = definition.schema.safeParse(raw);
    return parsed.success
      ? { ok: true, value: parsed.data }
      : { ok: false, error: new StorageError("invalido", key, parsed.error) };
  };
  return {
    key,
    name: definition.name,
    schema: definition.schema,
    fallback: definition.fallback,
    read() {
      const raw = readRaw(key);
      if (!raw.ok) return raw;
      if (raw.value === null) return { ok: true, value: null };
      return parse(raw.value);
    },
    readOrFallback() {
      const result = this.read();
      return result.ok && result.value !== null ? result.value : definition.fallback();
    },
    write(value) {
      const parsed = parse(value);
      if (!parsed.ok) return parsed;
      const written = writeRaw(key, parsed.value);
      return written.ok ? parsed : written;
    },
    remove() {
      return removeRaw(key);
    },
  };
}

/* ------------------------------------------------------------------ compatibilidade */

/**
 * Leitura simples de uma chave "rf:<nome>" sem versão (formato da base anterior).
 * Mantida para a migração e para os testes antigos; código novo usa defineStore.
 */
export function readSaved(key: string): unknown {
  const result = readRaw(`${STORAGE_PREFIX}${key}`);
  return result.ok ? result.value : null;
}

/** Escrita simples numa chave "rf:<nome>" sem versão. Código novo usa defineStore. */
export function writeSaved(key: string, value: unknown): boolean {
  return writeRaw(`${STORAGE_PREFIX}${key}`, value).ok;
}
