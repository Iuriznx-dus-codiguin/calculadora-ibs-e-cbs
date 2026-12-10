import type { ProductId } from "./products";

/**
 * Códigos de acesso. Aqui ficam SÓ os hashes SHA-256 — nunca o código em texto.
 *
 * Para criar um código novo:
 *   1. Escolha um código longo e aleatório (o repositório é público e o hash fica visível;
 *      códigos curtos podem ser descobertos por tentativa). Ex.: RF-CORE-7Q4M-X2KD-9TPA.
 *   2. Rode `npm run hash SEU-CODIGO` e cole a linha impressa na lista abaixo.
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
  /** Código de demonstração (publicado no LEIAME). Segue a regra CODIGOS_DEMO abaixo. */
  demo?: boolean;
}

/**
 * Onde os códigos de demonstração funcionam:
 * - "desenvolvimento": só em `npm run dev` e na pré-visualização do editor (padrão, mais seguro:
 *   o repositório é público e um dos códigos de demonstração libera tudo);
 * - "sempre": também no site publicado (use só antes de começar a vender);
 * - "nunca": desligados em qualquer ambiente.
 */
export const CODIGOS_DEMO: "desenvolvimento" | "sempre" | "nunca" = "desenvolvimento";

export const accessCodes: AccessCode[] = [
  // Demonstração: calculadora
  {
    hash: "23b9f088fc44c5560902f9e581b041b0cfed2052bc606ef58a86c460af23ac3e",
    produtos: ["core"],
    versaoMaxima: "1.1",
    demo: true,
  },
  // Demonstração: calculadora + split
  {
    hash: "866c588ef6004a57374eb19224ed4c8eb124dd0ad5c324510380d97c947f1e0d",
    produtos: ["core", "split"],
    versaoMaxima: "1.1",
    demo: true,
  },
  // Demonstração: tudo, inclusive o Acesso Vitalício
  {
    hash: "dccbc9ae87aff72be5ee5118f2f756aeaf3fcc86b8bfa44f2dc387f737263a90",
    produtos: ["core", "lifetime", "split", "planejamento", "combo_pro"],
    versaoMaxima: "1.1",
    demo: true,
  },
];

/** Os códigos de demonstração valem neste ambiente? */
export function demoPermitido(
  modo: typeof CODIGOS_DEMO = CODIGOS_DEMO,
  desenvolvimento: boolean = import.meta.env.DEV,
): boolean {
  return modo === "sempre" || (modo === "desenvolvimento" && desenvolvimento);
}

/** Códigos aceitos neste ambiente. */
export function codigosAceitos(lista: AccessCode[] = accessCodes, demo = demoPermitido()) {
  return lista.filter((code) => !code.demo || demo);
}

/** Mesma normalização do script `npm run hash`: maiúsculas e sem espaços. */
export const normalizeCode = (code: string) => code.toUpperCase().replace(/\s/g, "");

export async function hashCode(code: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(normalizeCode(code)),
  );
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
