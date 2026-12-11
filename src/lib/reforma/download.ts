/** Baixa um texto como arquivo, só no navegador (nada é enviado pela rede). */
export function baixarArquivo(nome: string, conteudo: string, tipo: string): boolean {
  if (typeof document === "undefined") return false;
  try {
    const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    const link = document.createElement("a");
    link.href = url;
    link.download = nome;
    link.rel = "noopener";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    return true;
  } catch {
    return false;
  }
}
