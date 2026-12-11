import { useId, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { BookmarkPlus, FileDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEngine, type MotorMontado } from "@/hooks/use-engine";
import {
  MAX_NOME_SIMULACAO,
  MENSAGEM_HISTORICO_CHEIO,
  adicionar,
  alterarHistorico,
  criarSimulacao,
  historicoCheio,
  historicoStore,
  nomeSugerido,
  type DadosDeSimulacao,
  type Simulacao,
} from "@/lib/reforma/historico";

type Aviso = { tipo: "ok" | "erro"; texto: string } | null;

function paraSimulacao(entrada: DadosDeSimulacao, nome: string, motor: MotorMontado): Simulacao {
  const opcoes = { nome, ajustes: motor.ajustes, versao: motor.versao.versao };
  switch (entrada.tipo) {
    case "calculadora":
      return criarSimulacao("calculadora", entrada.dados, opcoes);
    case "split":
      return criarSimulacao("split", entrada.dados, opcoes);
    case "planejamento":
      return criarSimulacao("planejamento", entrada.dados, opcoes);
    case "comparador":
      return criarSimulacao("comparador", entrada.dados, opcoes);
  }
}

/**
 * Gera e baixa o PDF de uma simulação. O relatório, o gerador e o jsPDF são carregados só agora,
 * fora do pacote da tela.
 */
export async function gerarPdfDaSimulacao(simulacao: Simulacao, motor: MotorMontado) {
  const [{ montarRelatorio }, { baixarPdf }] = await Promise.all([
    import("./relatorio"),
    import("../pdf/gerar-pdf"),
  ]);
  await baixarPdf(simulacao, montarRelatorio(simulacao, motor), motor.versao);
}

export const ERRO_PDF =
  "Não foi possível gerar o PDF. Confira a conexão (a primeira geração baixa o gerador de PDF) e tente de novo.";

/** "Salvar no histórico" e "Baixar PDF" das telas de simulação. */
export function AcoesSimulacao({ simulacao }: { simulacao: DadosDeSimulacao }) {
  const motor = useEngine();
  const idNome = useId();
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState("");
  const [erroNome, setErroNome] = useState<string | null>(null);
  const [cheio, setCheio] = useState(false);
  const [gerando, setGerando] = useState(false);
  const [aviso, setAviso] = useState<Aviso>(null);

  const abrir = () => {
    const lido = historicoStore.read();
    setCheio(lido.ok && lido.value !== null && historicoCheio(lido.value));
    setNome(nomeSugerido(simulacao));
    setErroNome(null);
    setAberto(true);
  };

  const salvar = (evento: FormEvent) => {
    evento.preventDefault();
    if (!nome.trim()) {
      setErroNome("Dê um nome à simulação.");
      return;
    }
    const nova = paraSimulacao(simulacao, nome, motor);
    const resultado = alterarHistorico((h) => adicionar(h, nova));
    if (!resultado.ok) {
      setErroNome(resultado.mensagem);
      return;
    }
    setAberto(false);
    setAviso({ tipo: "ok", texto: `“${nova.nome}” foi salva no histórico deste navegador.` });
  };

  const baixar = async () => {
    setGerando(true);
    setAviso(null);
    try {
      await gerarPdfDaSimulacao(paraSimulacao(simulacao, nomeSugerido(simulacao), motor), motor);
    } catch {
      setAviso({ tipo: "erro", texto: ERRO_PDF });
    } finally {
      setGerando(false);
    }
  };

  return (
    <div className="acoes-simulacao">
      <p className="acoes-simulacao-texto">
        Guarde esta simulação no histórico deste navegador para comparar depois, ou baixe um
        relatório em PDF.
      </p>
      <div className="acoes-simulacao-botoes">
        <Button type="button" variant="outline" onClick={abrir}>
          <BookmarkPlus aria-hidden="true" /> Salvar no histórico
        </Button>
        <Button type="button" variant="outline" onClick={baixar} disabled={gerando}>
          {gerando ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <FileDown aria-hidden="true" />
          )}
          {gerando ? "Gerando PDF…" : "Baixar PDF"}
        </Button>
      </div>
      <p
        className={`acoes-simulacao-aviso ${aviso?.tipo === "erro" ? "is-erro" : ""}`}
        role="status"
        aria-live="polite"
      >
        {aviso?.texto}
        {aviso?.tipo === "ok" && (
          <>
            {" "}
            <Link to="/historico">Ver histórico</Link>
          </>
        )}
      </p>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent>
          <form onSubmit={salvar} noValidate>
            <DialogHeader>
              <DialogTitle>Salvar no histórico</DialogTitle>
              <DialogDescription>
                Guarda as entradas, o cenário e a versão de parâmetros só neste navegador. Os
                resultados são recalculados sempre que você abrir a simulação.
              </DialogDescription>
            </DialogHeader>
            {cheio ? (
              <p className="historico-cheio" role="alert">
                {MENSAGEM_HISTORICO_CHEIO} <Link to="/historico">Abrir o histórico</Link>
              </p>
            ) : (
              <div className="campo-dialogo">
                <Label htmlFor={idNome}>Nome da simulação</Label>
                <Input
                  id={idNome}
                  value={nome}
                  maxLength={MAX_NOME_SIMULACAO}
                  onChange={(e) => {
                    setNome(e.target.value);
                    setErroNome(null);
                  }}
                  aria-invalid={erroNome !== null}
                  aria-describedby={erroNome ? `${idNome}-erro` : undefined}
                  autoFocus
                />
                {erroNome && (
                  <p id={`${idNome}-erro`} className="field-error" role="alert">
                    {erroNome}
                  </p>
                )}
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAberto(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={cheio}>
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
