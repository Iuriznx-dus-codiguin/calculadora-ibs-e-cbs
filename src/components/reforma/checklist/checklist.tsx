import { useDeferredValue, useMemo, useState } from "react";
import { ArrowRight, ChevronDown, ClipboardCheck, Filter, ListTodo, RotateCcw } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { CampoSelecao } from "@/components/reforma/comum/campos";
import { useStoredState } from "@/hooks/use-stored-state";
import { percent } from "@/lib/reforma/format";
import {
  CHECKLIST,
  STATUS_CHECKLIST,
  checklistStore,
  comProgresso,
  progressoDe,
  progressoGeral,
  progressoPorArea,
  proximasAcoes,
  type AcaoChecklist,
  type ProgressoAcao,
  type StatusChecklist,
} from "@/lib/reforma/modulos/checklist";
import { storageErrorMessage } from "@/lib/reforma/storage";

const TODOS = -1;
const TODOS_TEXTO = "__todos__";

const classeStatus: Record<StatusChecklist, string> = {
  "Não iniciado": "is-pendente",
  "Em andamento": "is-andamento",
  Concluído: "is-concluido",
  "Não se aplica": "is-na",
};

const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

function Barra({ pct, rotulo }: { pct: number; rotulo: string }) {
  const valor = Math.round(pct * 100);
  return (
    <div
      className="check-barra"
      role="progressbar"
      aria-label={rotulo}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={valor}
      aria-valuetext={`${valor}%`}
    >
      <span style={{ width: `${valor}%` }} />
    </div>
  );
}

function Acao({
  acao,
  progresso,
  onChange,
}: {
  acao: AcaoChecklist;
  progresso: ProgressoAcao;
  onChange: (parcial: Partial<ProgressoAcao>) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const base = `acao-${acao.id}`;
  const temDetalhes = Boolean(progresso.responsavel || progresso.notas);
  return (
    <article
      id={base}
      className={`check-acao ${classeStatus[progresso.status]}`}
      aria-labelledby={`${base}-titulo`}
      tabIndex={-1}
    >
      <div className="check-acao-topo">
        <div>
          <h4 id={`${base}-titulo`}>
            <span className="check-acao-numero">{acao.id}.</span> {acao.action}
          </h4>
          <p>{acao.why}</p>
        </div>
        <span className="check-prazo">{acao.when}</span>
      </div>
      <div className="check-acao-campos">
        <CampoSelecao
          id={`${base}-status`}
          rotulo={
            <>
              Status<span className="sr-only"> da ação {acao.id}</span>
            </>
          }
          valor={progresso.status}
          onChange={(status) => onChange({ status })}
          opcoes={STATUS_CHECKLIST.map((valor) => ({ valor, rotulo: valor }))}
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-expanded={aberto}
          aria-controls={`${base}-detalhes`}
          onClick={() => setAberto((a) => !a)}
        >
          Responsável e notas
          {temDetalhes && !aberto && (
            <span className="check-resumo">
              {progresso.responsavel ? ` · ${progresso.responsavel}` : ""}
              {progresso.notas ? " · com notas" : ""}
            </span>
          )}
          <ChevronDown
            aria-hidden="true"
            className={aberto ? "check-seta is-aberta" : "check-seta"}
          />
        </Button>
      </div>
      {aberto && (
        <div id={`${base}-detalhes`} className="check-detalhes">
          <div className="field">
            <label htmlFor={`${base}-responsavel`}>Responsável</label>
            <Input
              id={`${base}-responsavel`}
              value={progresso.responsavel}
              maxLength={80}
              autoComplete="off"
              placeholder="Ex.: financeiro, contador"
              onChange={(e) => onChange({ responsavel: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor={`${base}-notas`}>Notas</label>
            <Textarea
              id={`${base}-notas`}
              value={progresso.notas}
              maxLength={2000}
              rows={3}
              onChange={(e) => onChange({ notas: e.target.value })}
            />
          </div>
        </div>
      )}
    </article>
  );
}

export function Checklist() {
  const {
    value: estado,
    setValue: setEstado,
    ready,
    error: erroStorage,
  } = useStoredState(checklistStore);
  const [area, setArea] = useState(TODOS);
  const [status, setStatus] = useState<string>(TODOS_TEXTO);
  const [prazo, setPrazo] = useState<string>(TODOS_TEXTO);
  const [busca, setBusca] = useState("");
  const buscaAdiada = useDeferredValue(busca);

  const geral = progressoGeral(estado);
  const porArea = progressoPorArea(estado);
  const proximas = proximasAcoes(estado, 5);
  const naoSeAplica = CHECKLIST.items.length - geral.aplicaveis;
  const prazosUsados = CHECKLIST.when.filter((w) => CHECKLIST.items.some((a) => a.when === w));

  const filtradas = useMemo(() => {
    const termo = normalizar(buscaAdiada.trim());
    return CHECKLIST.items.filter((a) => {
      if (area !== TODOS && a.area !== area) return false;
      if (prazo !== TODOS_TEXTO && a.when !== prazo) return false;
      if (status !== TODOS_TEXTO && progressoDe(estado, a.id).status !== status) return false;
      if (termo && !normalizar(`${a.action} ${a.why}`).includes(termo)) return false;
      return true;
    });
  }, [area, prazo, status, buscaAdiada, estado]);
  const comFiltro =
    area !== TODOS || status !== TODOS_TEXTO || prazo !== TODOS_TEXTO || busca !== "";

  const atualizar = (id: number, parcial: Partial<ProgressoAcao>) =>
    setEstado((anterior) => comProgresso(anterior, id, parcial));
  const limparFiltros = () => {
    setArea(TODOS);
    setStatus(TODOS_TEXTO);
    setPrazo(TODOS_TEXTO);
    setBusca("");
  };
  const irPara = (id: number) => {
    limparFiltros();
    requestAnimationFrame(() => {
      const alvo = document.getElementById(`acao-${id}`);
      alvo?.scrollIntoView({ block: "center" });
      alvo?.focus({ preventScroll: true });
    });
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">MÓDULO · PREPARAÇÃO</div>
          <h1>Checklist</h1>
          <p>
            {CHECKLIST.items.length} ações em {CHECKLIST.areas.length} áreas para preparar a empresa
            para a reforma, com status, responsável e notas.
          </p>
        </div>
      </div>

      {!ready ? (
        <div className="calc-carregando" role="status" aria-label="Carregando o checklist">
          <Skeleton className="h-[420px] w-full" />
        </div>
      ) : (
        <>
          {erroStorage && (
            <p className="storage-warning" role="status">
              {storageErrorMessage(erroStorage.kind)} O checklist continua funcionando, mas o
              progresso pode não ficar salvo neste navegador.
            </p>
          )}

          <section
            className="results-section check-painel"
            aria-labelledby="check-progresso-titulo"
          >
            <div className="check-geral">
              <div className="results-heading">
                <h2 id="check-progresso-titulo">Progresso</h2>
                <span>
                  {geral.concluidas} de {geral.aplicaveis} ações concluídas
                </span>
              </div>
              <strong className="check-pct">{percent(geral.pct, 0)}</strong>
              <Barra pct={geral.pct} rotulo="Progresso geral do checklist" />
              <p className="field-hint">
                {naoSeAplica > 0
                  ? `${naoSeAplica} ${naoSeAplica === 1 ? "ação marcada" : "ações marcadas"} como “Não se aplica” ficam fora da conta.`
                  : "Marque “Não se aplica” no que não vale para a sua empresa: a ação sai da conta."}
              </p>
            </div>
            <ul className="check-areas">
              {porArea.map((a) => (
                <li key={a.area}>
                  <button
                    type="button"
                    className="check-area"
                    aria-pressed={area === a.area}
                    onClick={() => setArea(area === a.area ? TODOS : a.area)}
                  >
                    <span className="check-area-nome">{a.nome}</span>
                    <span className="check-area-conta">
                      {a.concluidas}/{a.aplicaveis}
                    </span>
                    <Barra pct={a.pct} rotulo={`Progresso em ${a.nome}`} />
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="calculator-input" aria-labelledby="check-proximas-titulo">
            <div className="section-heading">
              <span className="section-icon" aria-hidden="true">
                <ListTodo size={18} />
              </span>
              <h2 id="check-proximas-titulo">Próximas ações</h2>
              <span className="section-caption">Pendentes com prazo mais próximo</span>
            </div>
            {proximas.length === 0 ? (
              <p className="field-hint">Nenhuma ação pendente. Bom trabalho!</p>
            ) : (
              <ol className="check-proximas">
                {proximas.map((a) => {
                  const p = progressoDe(estado, a.id);
                  return (
                    <li key={a.id}>
                      <span className="check-prazo">{a.when}</span>
                      <span className="check-proxima-texto">
                        {a.action}
                        <small>
                          {CHECKLIST.areas[a.area]} · {p.status}
                        </small>
                      </span>
                      <Button type="button" variant="ghost" size="sm" onClick={() => irPara(a.id)}>
                        Ir para a ação <ArrowRight aria-hidden="true" />
                        <span className="sr-only"> {a.id}</span>
                      </Button>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          <section className="calculator-input" aria-labelledby="check-filtros-titulo">
            <div className="section-heading">
              <span className="section-icon" aria-hidden="true">
                <Filter size={18} />
              </span>
              <h2 id="check-filtros-titulo">Filtros</h2>
              <span className="section-caption" role="status">
                {filtradas.length} {filtradas.length === 1 ? "ação" : "ações"}
              </span>
            </div>
            <div className="calc-grupo">
              <CampoSelecao
                id="check-filtro-area"
                rotulo="Área"
                valor={area}
                onChange={setArea}
                opcoes={[
                  { valor: TODOS, rotulo: "Todas as áreas" },
                  ...CHECKLIST.areas.map((nome, i) => ({ valor: i, rotulo: nome })),
                ]}
              />
              <CampoSelecao
                id="check-filtro-status"
                rotulo="Status"
                valor={status}
                onChange={setStatus}
                opcoes={[
                  { valor: TODOS_TEXTO, rotulo: "Todos" },
                  ...STATUS_CHECKLIST.map((valor) => ({ valor, rotulo: valor })),
                ]}
              />
              <CampoSelecao
                id="check-filtro-prazo"
                rotulo="Prazo"
                valor={prazo}
                onChange={setPrazo}
                opcoes={[
                  { valor: TODOS_TEXTO, rotulo: "Todos" },
                  ...prazosUsados.map((valor) => ({ valor, rotulo: valor })),
                ]}
              />
              <div className="field">
                <label htmlFor="check-busca">Buscar ação</label>
                <Input
                  id="check-busca"
                  type="search"
                  value={busca}
                  maxLength={80}
                  autoComplete="off"
                  placeholder="Ex.: cadastro, preço, contrato"
                  onChange={(e) => setBusca(e.target.value)}
                />
              </div>
            </div>
            <div className="modulo-acoes-linha">
              <Button type="button" variant="ghost" onClick={limparFiltros} disabled={!comFiltro}>
                Limpar filtros
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={Object.keys(estado.itens).length === 0}
                  >
                    <RotateCcw aria-hidden="true" /> Recomeçar o checklist
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Apagar o progresso do checklist?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Status, responsáveis e notas das {Object.keys(estado.itens).length} ações
                      preenchidas saem deste navegador. Não dá para desfazer.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={() => setEstado({ itens: {} })}>
                      Apagar o progresso
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </section>

          <h2 id="check-lista-titulo" className="sr-only">
            Ações do checklist
          </h2>
          {filtradas.length === 0 ? (
            <div className="modulo-vazio" role="status">
              <ClipboardCheck size={28} aria-hidden="true" />
              <h3>Nenhuma ação com esses filtros</h3>
              <Button type="button" variant="outline" onClick={limparFiltros}>
                Limpar filtros
              </Button>
            </div>
          ) : (
            CHECKLIST.areas.map((nome, i) => {
              const daArea = filtradas.filter((a) => a.area === i);
              if (!daArea.length) return null;
              return (
                <section key={nome} className="check-grupo" aria-labelledby={`check-area-${i}`}>
                  <h3 id={`check-area-${i}`}>{nome}</h3>
                  {daArea.map((acao) => (
                    <Acao
                      key={acao.id}
                      acao={acao}
                      progresso={progressoDe(estado, acao.id)}
                      onChange={(parcial) => atualizar(acao.id, parcial)}
                    />
                  ))}
                </section>
              );
            })
          )}

          <p className="table-note">
            Seu progresso fica salvo só neste navegador. Nada é enviado para servidores.
          </p>
        </>
      )}
    </>
  );
}
