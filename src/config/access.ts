import type { ProductId } from "./products";

/**
 * Códigos de acesso. Aqui ficam SÓ os hashes SHA-256 — nunca o código em texto.
 *
 * Para criar um código novo:
 *   1. Escolha um código longo e aleatório (o repositório é público e o hash fica visível;
 *      códigos curtos podem ser descobertos por tentativa).
 *   2. Rode `npm run hash SEU-CODIGO` e troque o hash da lista abaixo.
 *   3. Configure o e-mail de entrega da plataforma de checkout com o código (veja o LEIAME).
 *
 * `versaoMaxima` é a última versão de parâmetros (src/data/versoes.ts) que o código inclui.
 * Quem tem `lifetime` recebe sempre a versão mais recente, independentemente deste campo.
 *
 * O bloqueio é uma conveniência de interface, não uma proteção forte: o app roda inteiro no
 * navegador.
 */
export interface AccessCode {
  hash: string;
  produtos: ProductId[];
  versaoMaxima: string;
}

/** Há um único código de acesso, que libera tudo, inclusive o Acesso Vitalício. */
export const accessCodes: AccessCode[] = [
  {
    hash: "4abcd5f3008c356659c0cb3a28286753c26dee5d108b23ecf65587a21d6cbb06",
    produtos: ["core", "lifetime", "split", "planejamento", "combo_pro"],
    versaoMaxima: "1.1",
  },
];

/** Mesma normalização do script `npm run hash`: maiúsculas e sem espaços. */
export const normalizeCode = (code: string) => code.toUpperCase().replace(/\s/g, "");

export async function hashCode(code: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(normalizeCode(code)),
  );
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
