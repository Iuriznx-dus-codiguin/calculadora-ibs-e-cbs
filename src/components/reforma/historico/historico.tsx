import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { GitCompareArrows, History, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useAccess } from "@/components/reforma/acesso/access-provider";
import { canUseCore, canUseModule, type ProductId } from "@/config/products";
import { montarMotor } from "@/hooks/use-engine";
import { useStoredState } from "@/hooks/use-stored-state";
import {
  MAX_SIMULACOES,
  NOME_DO_TIPO,
  TIPOS_SIMULACAO,
  abrirNaFerramenta,
  alterarHistorico,
  duplicar,
  excluir,
  historicoStore,
  podemSerComparadas,
  renomear,
  versaoDoRecalculo,
  type Simulacao,
  type TipoSimulacao,
} from "@/lib/reforma/historico";
import { avisarGravacao, storageErrorMessage } from "@/lib/reforma/storage";
import { versaoMaisRecente } from "@/lib/reforma/versao";
import { ERRO_PDF, gerarPdfDaSimulacao } from "./acoes-simulacao";
import { CartaoSimulacao } from "./cartao-simulacao";
import { ComparacaoLadoALado } from "./comparacao";
import { montarRelatorio, type Relatorio } from "./relatorio";
import { SecaoBackup } from "./secao-backup";

type Filtro = TipoSimulacao | "todos";
type Aviso = { tipo: "ok" | "erro"; texto: string } | null;

function liberado(tipo: TipoSimulacao, produtos: readonly ProductId[]) {
  return tipo === "calculadora" ? canUseCore(produtos) : canUseModule(produtos, tipo);
}

export function Historico() {
  const { value: historico, ready, error } = useStoredState(historicoStore);
  const { products, versao } = useAccess();
  const navigate = useNavigate();
  const versaoEmUso = versao ?? versaoMaisRecente();

  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [comparando, setComparando] = useState(false);
  const [selecionadas, setSelecionadas] = useState<string[]>([]);
  const [gerandoPdf, setGerandoPdf] = useState<string | null>(null);
  const [aviso, setAviso] = useState<Aviso>(null);

  /** Cada simulação é recalculada pelo motor com a versão e os ajustes dela. */
  const calculadas = useMemo(
    () =>
      historico.simulacoes.map((simulacao) => {
        const versaoRecalculo = versaoDoRecalculo(simulacao.versao, versaoEmUso);
        const ok = liberado(simulacao.tipo, products);
        let relatorio: Relatorio | null = null;
        if (ok) {
          try {
            relatorio = montarRelatorio(simulacao, montarMotor(versaoRecalculo, simulacao.ajustes));
          } catch {
            relatorio = null;
          }
        }
        return { simulacao, versaoRecalculo, liberada: ok, relatorio };
      }),
    [historico, products, versaoEmUso],
  );

  const visiveis = calculadas.filter((c) => filtro === "todos" || c.simulacao.tipo === filtro);
  const contagem = (tipo: TipoSimulacao) =>
    historico.simulacoes.filter((s) => s.tipo === tipo).length;
  const escolhidas = selecionadas
    .map((id) => calculadas.find((c) => c.simulacao.id === id))
    .filter((c) => c !== undefined);
  const primeira = escolhidas[0];
  const segunda = escolhidas[1];

  const mudar = (resultado: ReturnType<typeof alterarHistorico>, ok: string) =>
    setAviso(
      resultado.ok ? { tipo: "ok", texto: ok } : { tipo: "erro", texto: resultado.mensagem },
    );

  const abrir = (simulacao: Simulacao) => {
    const resultado = abrirNaFerramenta(simulacao);
    if (!resultado.ok) {
      setAviso({ tipo: "erro", texto: resultado.mensagem });
      return;
    }
    if (simulacao.tipo === "calculadora") void navigate({ to: "/calculadora" });
    else void navigate({ to: "/modulos/$modulo", params: { modulo: simulacao.tipo } });
  };

  const pdf = async (simulacao: Simulacao, versaoRecalculo: typeof versaoEmUso) => {
    setGerandoPdf(simulacao.id);
    setAviso(null);
    try {
      await gerarPdfDaSimulacao(simulacao, montarMotor(versaoRecalculo, simulacao.ajustes));
    } catch {
      setAviso({ tipo: "erro", texto: ERRO_PDF });
    } finally {
      setGerandoPdf(null);
    }
  };

  const selecionar = (simulacao: Simulacao, marcada: boolean) =>
    setSelecionadas((atuais) =>
      marcada
        ? [...atuais.filter((id) => id !== simulacao.id), simulacao.id].slice(-2)
        : atuais.filter((id) => id !== simulacao.id),
    );

  const podeSelecionar = (simulacao: Simulacao) => {
    if (selecionadas.length >= 2) return false;
    const outra = primeira?.simulacao;
    return !outra || podemSerComparadas(outra, simulacao);
  };

  const recomecar = () => {
    const gravado = historicoStore.write({ simulacoes: [] });
    if (gravado.ok) {
      avisarGravacao(historicoStore.key);
      setAviso({ tipo: "ok", texto: "O histórico foi recomeçado." });
    } else setAviso({ tipo: "erro", texto: storageErrorMessage(gravado.error.kind) });
  };

  const danificado = error !== null && error.kind !== "indisponivel";

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">SUAS SIMULAÇÕES</div>
          <h1>Histórico</h1>
          <p>
            Até {MAX_SIMULACOES} simulações salvas: abra, duplique, renomeie, compare duas e baixe o
            PDF.
          </p>
        </div>
      </div>

      <p className="historico-privacidade" role="note">
        <ShieldCheck size={18} aria-hidden="true" />
        <span>
          <strong>Os dados ficam só neste navegador.</strong> Nada é enviado para servidores. Limpar
          os dados do navegador apaga o histórico: exporte um backup de vez em quando.
        </span>
      </p>

      {!ready ? (
        <div className="calc-carregando" role="status" aria-label="Carregando o histórico">
          <Skeleton className="h-[320px] w-full" />
        </div>
      ) : (
        <>
          {error && (
            <div className="storage-warning" role="alert">
              <p>
                {danificado
                  ? "O histórico salvo neste navegador está danificado e não pôde ser lido."
                  : storageErrorMessage(error.kind)}
              </p>
              {danificado && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button type="button" variant="outline" size="sm">
                      Recomeçar o histórico
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Recomeçar o histórico?</AlertDialogTitle>
                      <AlertDialogDescription>
                        O conteúdo danificado será apagado e o histórico começará vazio. Se você tem
                        um backup, poderá importá-lo em seguida.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction onClick={recomecar}>Recomeçar</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          )}

          {historico.simulacoes.length === 0 ? (
            <div className="modulo-vazio">
              <History size={30} aria-hidden="true" />
              <h2>Nenhuma simulação salva</h2>
              <p>
                Na Calculadora ou nos módulos, use “Salvar no histórico” no fim da tela. A simulação
                aparece aqui para abrir de novo, comparar e baixar em PDF.
              </p>
              <Button asChild>
                <Link to="/calculadora">Ir para a Calculadora</Link>
              </Button>
            </div>
          ) : (
            <section aria-labelledby="historico-lista-titulo">
              <div className="results-heading">
                <h2 id="historico-lista-titulo">Simulações salvas</h2>
                <span>
                  {historico.simulacoes.length} de {MAX_SIMULACOES}
                </span>
              </div>

              <div className="historico-barra">
                <div className="regime-chips" role="group" aria-label="Filtrar por tipo">
                  <Button
                    type="button"
                    variant="regime"
                    aria-pressed={filtro === "todos"}
                    onClick={() => setFiltro("todos")}
                  >
                    Todas ({historico.simulacoes.length})
                  </Button>
                  {TIPOS_SIMULACAO.filter((t) => contagem(t) > 0).map((tipo) => (
                    <Button
                      key={tipo}
                      type="button"
                      variant="regime"
                      aria-pressed={filtro === tipo}
                      onClick={() => setFiltro(tipo)}
                    >
                      {NOME_DO_TIPO[tipo]} ({contagem(tipo)})
                    </Button>
                  ))}
                </div>
                <Button
                  type="button"
                  variant={comparando ? "default" : "outline"}
                  aria-pressed={comparando}
                  onClick={() => {
                    setComparando((v) => !v);
                    setSelecionadas([]);
                  }}
                  disabled={historico.simulacoes.length < 2}
                >
                  <GitCompareArrows aria-hidden="true" /> Comparar duas
                </Button>
              </div>

              {comparando && !segunda && (
                <p className="historico-instrucao" role="status">
                  {primeira
                    ? `Agora escolha outra simulação do tipo ${NOME_DO_TIPO[primeira.simulacao.tipo]}.`
                    : "Marque “Comparar” em duas simulações do mesmo tipo."}
                </p>
              )}

              {comparando && primeira?.relatorio && segunda?.relatorio && (
                <ComparacaoLadoALado
                  a={{ simulacao: primeira.simulacao, relatorio: primeira.relatorio }}
                  b={{ simulacao: segunda.simulacao, relatorio: segunda.relatorio }}
                  onFechar={() => {
                    setComparando(false);
                    setSelecionadas([]);
                  }}
                />
              )}

              <p
                className={`acoes-simulacao-aviso ${aviso?.tipo === "erro" ? "is-erro" : ""}`}
                role="status"
                aria-live="polite"
              >
                {aviso?.texto}
              </p>

              {visiveis.length === 0 ? (
                <p className="historico-instrucao">Nenhuma simulação deste tipo.</p>
              ) : (
                <ul className="historico-lista">
                  {visiveis.map(({ simulacao, relatorio, liberada, versaoRecalculo }) => (
                    <li key={simulacao.id}>
                      <CartaoSimulacao
                        simulacao={simulacao}
                        relatorio={relatorio}
                        liberada={liberada}
                        versaoRecalculo={versaoRecalculo}
                        versaoEmUso={versaoEmUso}
                        comparando={comparando}
                        selecionada={selecionadas.includes(simulacao.id)}
                        podeSelecionar={liberada && relatorio !== null && podeSelecionar(simulacao)}
                        gerandoPdf={gerandoPdf === simulacao.id}
                        onSelecionar={(marcada) => selecionar(simulacao, marcada)}
                        onAbrir={() => abrir(simulacao)}
                        onPdf={() => void pdf(simulacao, versaoRecalculo)}
                        onDuplicar={() =>
                          mudar(
                            alterarHistorico((h) => duplicar(h, simulacao.id)),
                            `Cópia de “${simulacao.nome}” criada.`,
                          )
                        }
                        onRenomear={(nome) => {
                          const resultado = alterarHistorico(
                            (h) => renomear(h, simulacao.id, nome),
                            "O nome não pode ficar vazio.",
                          );
                          if (resultado.ok) setAviso({ tipo: "ok", texto: "Nome atualizado." });
                          return resultado.ok;
                        }}
                        onExcluir={() => {
                          setSelecionadas((atuais) => atuais.filter((id) => id !== simulacao.id));
                          mudar(
                            alterarHistorico((h) => excluir(h, simulacao.id)),
                            `“${simulacao.nome}” foi excluída.`,
                          );
                        }}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <SecaoBackup versaoParametros={versaoEmUso.versao} />
        </>
      )}
    </>
  );
}
