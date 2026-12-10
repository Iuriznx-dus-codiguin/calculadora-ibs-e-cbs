import type { ProductId } from "./products";
export interface AccessCode {
  hash: string;
  produtos: ProductId[];
  versaoMaxima: number;
}
// Códigos de demonstração. Substitua/adicione hashes gerados com npm run hash CODIGO.
// Bloqueio local de conveniência: não é uma proteção forte de conteúdo.
export const accessCodes: AccessCode[] = [
  {
    hash: "23b9f088fc44c5560902f9e581b041b0cfed2052bc606ef58a86c460af23ac3e",
    produtos: ["core"],
    versaoMaxima: 1.1,
  },
  {
    hash: "866c588ef6004a57374eb19224ed4c8eb124dd0ad5c324510380d97c947f1e0d",
    produtos: ["core", "split"],
    versaoMaxima: 1.1,
  },
  {
    hash: "dccbc9ae87aff72be5ee5118f2f756aeaf3fcc86b8bfa44f2dc387f737263a90",
    produtos: ["core", "lifetime", "split", "planejamento", "combo_pro"],
    versaoMaxima: 1.1,
  },
];
export const normalizeCode = (code: string) => code.toUpperCase().replace(/\s/g, "");
export const supportsVersion = (code: AccessCode, version: number) =>
  code.versaoMaxima >= version || code.produtos.includes("lifetime");
export async function hashCode(code: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(normalizeCode(code)),
  );
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
