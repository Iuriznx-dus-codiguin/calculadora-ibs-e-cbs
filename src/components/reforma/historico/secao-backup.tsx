import { useRef, useState, type ChangeEvent } from "react";
import { DatabaseBackup, Download, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ROTULO_SECAO,
  TAMANHO_MAXIMO_BACKUP,
  aplicarBackup,
  lerBackup,
  montarBackup,
  nomeArquivoBackup,
  type SecaoLida,
} from "@/lib/reforma/backup";
import { baixarArquivo } from "@/lib/reforma/download";

type Aviso = { tipo: "ok" | "erro"; texto: string } | null;

interface Previa {
  nomeArquivo: string;
  exportadoEm: Date | null;
  secoes: SecaoLida[];
  ignoradas: { chave: string; motivo: string }[];
}

const dataHora = (data: Date) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(data);

const listar = (itens: string[]) =>
  itens.length <= 1 ? (itens[0] ?? "") : `${itens.slice(0, -1).join(", ")} e ${itens.at(-1)}`;

/** Exportar e importar um backup em JSON de tudo o que o app guarda neste navegador. */
export function SecaoBackup({ versaoParametros }: { versaoParametros: string }) {
  const arquivo = useRef<HTMLInputElement>(null);
  const [aviso, setAviso] = useState<Aviso>(null);
  const [previa, setPrevia] = useState<Previa | null>(null);

  const exportar = () => {
    const { conteudo, secoes } = montarBackup(versaoParametros);
    if (!secoes.length) {
      setAviso({ tipo: "erro", texto: "Ainda não há dados salvos neste navegador para o backup." });
      return;
    }
    const ok = baixarArquivo(nomeArquivoBackup(), conteudo, "application/json");
    setAviso(
      ok
        ? {
            tipo: "ok",
            texto: `Backup baixado com: ${listar(secoes.map((s) => ROTULO_SECAO[s]))}. Guarde o arquivo em um lugar seguro.`,
          }
        : { tipo: "erro", texto: "O navegador não permitiu baixar o arquivo." },
    );
  };

  const escolher = async (evento: ChangeEvent<HTMLInputElement>) => {
    const escolhido = evento.target.files?.[0];
    evento.target.value = "";
    setPrevia(null);
    if (!escolhido) return;
    if (escolhido.size > TAMANHO_MAXIMO_BACKUP) {
      setAviso({
        tipo: "erro",
        texto: "Arquivo grande demais para um backup do app (máximo de 2 MB).",
      });
      return;
    }
    let texto: string;
    try {
      texto = await escolhido.text();
    } catch {
      setAviso({ tipo: "erro", texto: "Não foi possível ler o arquivo escolhido." });
      return;
    }
    const lido = lerBackup(texto);
    if (!lido.ok) {
      setAviso({ tipo: "erro", texto: lido.erro });
      return;
    }
    if (!lido.secoes.length) {
      setAviso({ tipo: "erro", texto: "O arquivo não tem nenhuma parte válida para importar." });
      return;
    }
    setAviso(null);
    setPrevia({ nomeArquivo: escolhido.name, ...lido });
  };

  const importar = () => {
    if (!previa) return;
    const { gravadas, falhas } = aplicarBackup(previa.secoes);
    setPrevia(null);
    if (falhas.length)
      setAviso({
        tipo: "erro",
        texto: `${gravadas.length ? `Importado: ${listar(gravadas.map((s) => ROTULO_SECAO[s]))}. ` : ""}Não foi possível gravar ${listar(falhas.map((f) => ROTULO_SECAO[f.secao]))}: ${falhas[0]?.erro ?? ""}`,
      });
    else
      setAviso({
        tipo: "ok",
        texto: `Backup importado: ${listar(gravadas.map((s) => ROTULO_SECAO[s]))}.`,
      });
  };

  return (
    <section className="historico-backup" aria-labelledby="historico-backup-titulo">
      <div className="section-heading">
        <span className="section-icon" aria-hidden="true">
          <DatabaseBackup size={18} />
        </span>
        <h2 id="historico-backup-titulo">Backup dos seus dados</h2>
      </div>
      <p className="historico-backup-texto">
        O histórico, as entradas das ferramentas, o cenário e o checklist ficam só neste navegador.
        Exporte um arquivo JSON para guardar uma cópia ou levar tudo para outro computador. O código
        de acesso não vai no backup: no outro navegador, digite o código de novo.
      </p>
      <div className="historico-backup-botoes">
        <Button type="button" variant="outline" onClick={exportar}>
          <Download aria-hidden="true" /> Exportar backup (JSON)
        </Button>
        <Button type="button" variant="outline" onClick={() => arquivo.current?.click()}>
          <Upload aria-hidden="true" /> Importar backup
        </Button>
        <input
          ref={arquivo}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={escolher}
        />
      </div>

      {previa && (
        <div className="historico-previa" role="region" aria-labelledby="historico-previa-titulo">
          <h3 id="historico-previa-titulo">Conferir antes de importar</h3>
          <p>
            {previa.nomeArquivo}
            {previa.exportadoEm && <> · exportado em {dataHora(previa.exportadoEm)}</>}
          </p>
          <ul>
            {previa.secoes.map((s) => (
              <li key={s.secao}>
                <strong>{ROTULO_SECAO[s.secao]}</strong>: {s.resumo}
              </li>
            ))}
          </ul>
          {previa.ignoradas.length > 0 && (
            <>
              <p className="historico-previa-subtitulo">Partes que não serão importadas:</p>
              <ul className="historico-previa-ignoradas">
                {previa.ignoradas.map((i) => (
                  <li key={i.chave}>
                    {i.chave}: {i.motivo}
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="historico-previa-alerta" role="note">
            Importar substitui, neste navegador, as partes listadas acima pelas do arquivo. As
            outras partes não mudam.
          </p>
          <div className="historico-backup-botoes">
            <Button type="button" onClick={importar}>
              Importar e substituir
            </Button>
            <Button type="button" variant="outline" onClick={() => setPrevia(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}

      <p
        className={`acoes-simulacao-aviso ${aviso?.tipo === "erro" ? "is-erro" : ""}`}
        role="status"
        aria-live="polite"
      >
        {aviso?.texto}
      </p>
    </section>
  );
}
