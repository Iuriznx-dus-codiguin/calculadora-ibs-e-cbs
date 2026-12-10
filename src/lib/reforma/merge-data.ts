/**
 * Mescla um payload de versão sobre os dados base, sem alterar nenhum dos dois.
 *
 * Regras (simples de propósito, para quem publica uma versão nova saber o que esperar):
 * - objetos são mesclados campo a campo, em profundidade;
 * - listas (cenários, setores, tratamentos…) são SUBSTITUÍDAS inteiras: para mudar um cenário,
 *   o payload traz a lista completa de cenários;
 * - números, textos e booleanos do payload substituem os da base;
 * - campos ausentes no payload ficam como na base.
 */

/** Tudo opcional em profundidade, exceto listas, que entram inteiras. */
export type DeepPartial<T> = T extends readonly unknown[]
  ? T
  : T extends object
    ? { [K in keyof T]?: DeepPartial<T[K]> }
    : T;

const CHAVES_PROIBIDAS = new Set(["__proto__", "constructor", "prototype"]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Object.prototype.toString.call(value) === "[object Object]";
}

function clone<T>(value: T): T {
  return value === undefined ? value : structuredClone(value);
}

function mergeValue(base: unknown, patch: unknown): unknown {
  if (patch === undefined) return clone(base);
  if (isPlainObject(base) && isPlainObject(patch)) {
    const out: Record<string, unknown> = {};
    for (const key of new Set([...Object.keys(base), ...Object.keys(patch)])) {
      if (CHAVES_PROIBIDAS.has(key)) continue;
      out[key] = Object.prototype.hasOwnProperty.call(patch, key)
        ? mergeValue(base[key], patch[key])
        : clone(base[key]);
    }
    return out;
  }
  return clone(patch);
}

export function mergeData<T>(base: T, payload?: NoInfer<DeepPartial<T>>): T {
  return mergeValue(base, payload) as T;
}
