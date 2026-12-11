import { useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Download,
  Equal,
  FileUp,
  ListPlus,
  Plus,
  Rows3,
  Trash2,
} from "lucide-react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { CampoDinheiro, CampoSelecao } from "@/components/reforma/comum/campos";
import { RodapeResultado } from "@/components/reforma/comum/rodape-resultado";
import { AcoesSimulacao } from "@/components/reforma/historico/acoes-simulacao";
import { useEngine } from "@/hooks/use-engine";
import { useStoredState } from "@/hooks/use-stored-state";
import { baixarArquivo } from "@/lib/reforma/download";
import { brl, numero, numeroAte, percent, sinal } from "@/lib/reforma/format";
import { ANOS_SPLIT } from "@/lib/reforma/modulos/split";
import {
  ITENS_EXEMPLO,
  MAX_ITENS,
  REGIMES_COMPARADOR,
  TAMANHO_MAXIMO_CSV,
  comparadorStore,
  exportarCsv,
  importarCsv,
  novoId,
  paraItensDoMotor,
  type ConfigComparador,
  type ItemComparador,
  type ResultadoImportacao,
} from "@/lib/reforma/modulos/comparador";
import { ANEXOS, OPCOES_SIMPLES } from "@/lib/reforma/simulacao";
import { storageErrorMessage } from "@/lib/reforma/storage";
import { rotuloVersao } from "@/lib/reforma/versao";
import { ItemCampos } from "./item-campos";

const QUASE_ZERO = 0.005;
const ERROS_VISIVEIS = 8;

function Variacao({ valor, pct }: { valor: number; pct?: number | undefined }) {
  const direcao = valor > QUASE_ZERO ? "sobe" : valor < -QUASE_ZERO ? "cai" : "igual";
  const Icone = direcao === "sobe" ? ArrowUpRight : direcao === "cai" ? ArrowDownRight : Equal;
  return (
    <span className={`comp-variacao is-${direcao}`}>
      <Icone size={14} aria-hidden="true" />
      {sinal(valor)}
      {brl(valor)}
      {pct !== undefined && (
        <small>
          {" "}
          ({sinal(pct)}
          {percent(pct)})
        </small>
      )}
      <span className="sr-only">
        {direcao === "sobe" ? " (aumento)" : direcao === "cai" ? " (redução)" : " (sem mudança)"}
      </span>
    </span>
  );
}

interface Previa extends ResultadoImportacao {
  arquivo: string;
}

export function Comparador() {
  const {
    value: estado,
    setValue: setEstado,
    ready,
    error: erroStorage,
  } = useStoredState(comparadorStore);
  const { engine, data, versao } = useEngine();
  const [abertos, setAbertos] = useState<Set<string>>(() => new Set());
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const arquivoRef = useRef<HTMLInputElement>(null);

  const { config, itens } = estado;
  const tratamentos = data.treatments.map((t) => t.name);
  const cheio = itens.length >= MAX_ITENS;

  // O motor ignora itens sem preço; as linhas voltam na mesma ordem dos itens com preço.
  const calculaveis = useMemo(() => itens.filter((i) => i.preco > 0), [itens]);
  const resultado = useMemo(
    () => engine.compare(config, paraItensDoMotor(calculaveis, data)),
    [engine, config, calculaveis, data],
  );
  const linhaDe = useMemo(() => {
    const mapa = new Map<string, (typeof resultado.rows)[number]>();
    calculaveis.forEach((item, i) => {
      const linha = resultado.rows[i];
      if (linha) mapa.set(item.id, linha);
    });
    return mapa;
  }, [calculaveis, resultado]);
  const idDaLinha = (linha: (typeof resultado.rows)[number]) =>
    calculaveis[resultado.rows.indexOf(linha)]?.id ?? linha.nome;

  const setConfig = <K extends keyof ConfigComparador>(chave: K, valor: ConfigComparador[K]) =>
    setEstado((anterior) => ({ ...anterior, config: { ...anterior.config, [chave]: valor } }));
  const setItens = (atualizar: (itens: ItemComparador[]) => ItemComparador[]) =>
    setEstado((anterior) => ({
      ...anterior,
      itens: atualizar(anterior.itens).slice(0, MAX_ITENS),
    }));
  const alternar = (id: string, aberto?: boolean) =>
    setAbertos((anterior) => {
      const novo = new Set(anterior);
      if (aberto ?? !novo.has(id)) novo.add(id);
      else novo.delete(id);
      return novo;
    });

  const adicionar = () => {
    if (cheio) return;
    const item: ItemComparador = {
      id: novoId(),
      nome: `Item ${itens.length + 1}`,
      tipo: "Produto",
      tratamento: tratamentos[0] ?? "Padrão (sem redução)",
      preco: 100,
      custo: 50,
      qtd: 1,
      tributoAtual: "ICMS",
      aliqAtual: 0.18,
      ipi: 0,
    };
    setItens((lista) => [...lista, item]);
    alternar(item.id, true);
    setMensagem(`${item.nome} adicionado. Preencha os dados abaixo.`);
    requestAnimationFrame(() => document.getElementById(`comp-${item.id}-nome`)?.focus());
  };

  const carregarExemplos = () => {
    setItens(() => ITENS_EXEMPLO.map((i) => ({ ...i, id: novoId() })));
    setAbertos(new Set());
    setMensagem(`${ITENS_EXEMPLO.length} itens de exemplo carregados.`);
  };

  const exportar = () => {
    const ok = baixarArquivo(
      "comparador-reforma.csv",
      exportarCsv(itens),
      "text/csv;charset=utf-8",
    );
    setMensagem(ok ? "Arquivo CSV gerado." : "O navegador não permitiu baixar o arquivo.");
  };

  const lerArquivo = async (e: ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0];
    e.target.value = "";
    if (!arquivo) return;
    if (arquivo.size > TAMANHO_MAXIMO_CSV) {
      setPrevia({
        arquivo: arquivo.name,
        itens: [],
        erros: [`O arquivo tem mais de ${numero(TAMANHO_MAXIMO_CSV / 1024)} KB.`],
      });
      return;
    }
    try {
      const texto = await arquivo.text();
      setPrevia({ arquivo: arquivo.name, ...importarCsv(texto, data) });
    } catch {
      setPrevia({ arquivo: arquivo.name, itens: [], erros: ["Não foi possível ler o arquivo."] });
    }
  };

  const aplicarImportacao = (modo: "substituir" | "adicionar") => {
    if (!previa) return;
    const vagas = modo === "substituir" ? MAX_ITENS : MAX_ITENS - itens.length;
    const entram = previa.itens.slice(0, Math.max(0, vagas));
    setItens((lista) => (modo === "substituir" ? entram : [...lista, ...entram]));
    setAbertos(new Set());
    setPrevia(null);
    setMensagem(
      `${entram.length} ${entram.length === 1 ? "item importado" : "itens importados"}` +
        (entram.length < previa.itens.length
          ? `; ${previa.itens.length - entram.length} ficaram de fora pelo limite de ${MAX_ITENS}.`
          : "."),
    );
  };

  const simples = config.regime === "Simples Nacional";
  const vagasParaAdicionar = MAX_ITENS - itens.length;

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">MÓDULO · ITEM A ITEM</div>
          <h1>Comparador</h1>
          <p>Compare até {MAX_ITENS} produtos e serviços antes e depois da reforma.</p>
        </div>
        <span className="reference-date">
          <CalendarDays size={15} aria-hidden="true" /> Parâmetros {rotuloVersao(versao)}
        </span>
      </div>

      {!ready ? (
        <div className="calc-carregando" role="status" aria-label="Carregando os itens">
          <Skeleton className="h-[420px] w-full" />
        </div>
      ) : (
        <>
          <section className="calculator-input" aria-labelledby="comp-config-titulo">
            <div className="section-heading">
              <span className="section-icon" aria-hidden="true">
                <Rows3 size={18} />
              </span>
              <h2 id="comp-config-titulo">Empresa</h2>
              <span className="section-caption">Vale para todos os itens</span>
            </div>
            <div className="calc-grupo">
              <CampoSelecao
                id="comp-regime"
                rotulo="Regime tributário hoje"
                valor={config.regime}
                onChange={(valor) => setConfig("regime", valor)}
                opcoes={REGIMES_COMPARADOR.map((valor) => ({ valor, rotulo: valor }))}
              />
              <CampoSelecao
                id="comp-ano"
                rotulo="Comparar com o ano"
                valor={config.ano}
                onChange={(valor) => setConfig("ano", valor)}
                opcoes={ANOS_SPLIT.map((valor) => ({ valor, rotulo: String(valor) }))}
              />
              {simples && (
                <>
                  <CampoDinheiro
                    id="comp-rbt12"
                    rotulo="Receita bruta dos últimos 12 meses (RBT12)"
                    valor={config.rbt12}
                    onChange={(valor) => setConfig("rbt12", valor)}
                  />
                  <CampoSelecao
                    id="comp-anexo"
                    rotulo="Anexo do Simples"
                    valor={config.anexo}
                    onChange={(valor) => setConfig("anexo", valor)}
                    opcoes={ANEXOS.map((valor) => ({ valor, rotulo: `Anexo ${valor}` }))}
                  />
                  <CampoSelecao
                    id="comp-opcao"
                    rotulo="Forma de recolher IBS e CBS"
                    valor={config.opcao}
                    onChange={(valor) => setConfig("opcao", valor)}
                    opcoes={OPCOES_SIMPLES.map((valor) => ({
                      valor,
                      rotulo:
                        valor === "Dentro do DAS"
                          ? "Dentro do DAS"
                          : "Por fora do DAS (regime regular)",
                    }))}
                  />
                </>
              )}
            </div>
          </section>

          <section className="calculator-input" aria-labelledby="comp-itens-titulo">
            <div className="section-heading">
              <span className="section-icon" aria-hidden="true">
                <ListPlus size={18} />
              </span>
              <h2 id="comp-itens-titulo">Seus itens</h2>
              <span className="section-caption">
                {itens.length} de {MAX_ITENS}
              </span>
            </div>

            <div className="comp-barra">
              <Button type="button" onClick={adicionar} disabled={cheio}>
                <Plus aria-hidden="true" /> Adicionar item
              </Button>
              <Button type="button" variant="outline" onClick={() => arquivoRef.current?.click()}>
                <FileUp aria-hidden="true" /> Importar CSV
              </Button>
              <input
                ref={arquivoRef}
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => void lerArquivo(e)}
              />
              <Button type="button" variant="outline" onClick={exportar} disabled={!itens.length}>
                <Download aria-hidden="true" /> Exportar CSV
              </Button>
              {itens.length === 0 ? (
                <Button type="button" variant="ghost" onClick={carregarExemplos}>
                  Carregar os {ITENS_EXEMPLO.length} exemplos
                </Button>
              ) : (
                <>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button type="button" variant="ghost">
                        Carregar os {ITENS_EXEMPLO.length} exemplos
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Trocar a lista pelos exemplos?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Os {itens.length} itens atuais serão substituídos pelos{" "}
                          {ITENS_EXEMPLO.length} itens de exemplo. Exporte um CSV antes se quiser
                          guardar a lista.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={carregarExemplos}>
                          Trocar pelos exemplos
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button type="button" variant="ghost">
                        <Trash2 aria-hidden="true" /> Remover todos
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Remover todos os itens?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Os {itens.length} itens saem da lista deste navegador. Não dá para
                          desfazer; exporte um CSV antes se quiser guardar.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => {
                            setItens(() => []);
                            setAbertos(new Set());
                            setMensagem("Lista esvaziada.");
                          }}
                        >
                          Remover todos
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </>
              )}
            </div>
            <p className="field-hint" role="status">
              {mensagem ??
                (cheio
                  ? `Limite de ${MAX_ITENS} itens atingido.`
                  : "CSV com colunas nome; tipo; tratamento; preco; custo; quantidade; tributo_atual; aliquota_atual_pct; ipi_pct.")}
            </p>

            {previa && (
              <div className="comp-previa" role="region" aria-labelledby="comp-previa-titulo">
                <h3 id="comp-previa-titulo">
                  {previa.arquivo}: {previa.itens.length}{" "}
                  {previa.itens.length === 1 ? "item válido" : "itens válidos"}
                </h3>
                {previa.erros.length > 0 && (
                  <>
                    <p>
                      {previa.erros.length}{" "}
                      {previa.erros.length === 1 ? "linha não entrou" : "problemas encontrados"}:
                    </p>
                    <ul>
                      {previa.erros.slice(0, ERROS_VISIVEIS).map((erro) => (
                        <li key={erro}>{erro}</li>
                      ))}
                      {previa.erros.length > ERROS_VISIVEIS && (
                        <li>e mais {previa.erros.length - ERROS_VISIVEIS}.</li>
                      )}
                    </ul>
                  </>
                )}
                <div className="comp-previa-acoes">
                  {previa.itens.length > 0 && (
                    <>
                      <Button type="button" onClick={() => aplicarImportacao("substituir")}>
                        Substituir a lista
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={vagasParaAdicionar <= 0}
                        onClick={() => aplicarImportacao("adicionar")}
                      >
                        Adicionar à lista
                        {vagasParaAdicionar < previa.itens.length &&
                          ` (cabem ${Math.max(0, vagasParaAdicionar)})`}
                      </Button>
                    </>
                  )}
                  <Button type="button" variant="ghost" onClick={() => setPrevia(null)}>
                    {previa.itens.length > 0 ? "Cancelar" : "Fechar"}
                  </Button>
                </div>
              </div>
            )}

            {itens.length === 0 ? (
              <div className="modulo-vazio">
                <Rows3 size={28} aria-hidden="true" />
                <h3>Nenhum item na lista</h3>
                <p>Adicione itens, importe um CSV ou carregue os exemplos para começar.</p>
              </div>
            ) : (
              <ol className="comp-lista">
                {itens.map((item) => {
                  const linha = linhaDe.get(item.id);
                  const aberto = abertos.has(item.id);
                  return (
                    <li key={item.id} className={`comp-item ${aberto ? "is-aberto" : ""}`}>
                      <div className="comp-item-topo">
                        <div className="comp-item-nome">
                          <strong>{item.nome}</strong>
                          <span>
                            {item.tipo} · {item.tratamento} · {numeroAte(item.qtd)} por mês
                          </span>
                        </div>
                        <div className="comp-item-resultado">
                          {linha ? (
                            <>
                              <span>
                                {brl(linha.antes)} → {brl(linha.depois)}
                                <small> por unidade</small>
                              </span>
                              <Variacao valor={linha.variacaoMes} pct={linha.variacaoPct} />
                            </>
                          ) : (
                            <span className="comp-sem-preco">Informe o preço para calcular</span>
                          )}
                        </div>
                        <div className="comp-item-acoes">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-expanded={aberto}
                            aria-controls={`comp-${item.id}-campos`}
                            onClick={() => alternar(item.id)}
                          >
                            {aberto ? "Fechar" : "Editar"}
                            <span className="sr-only"> {item.nome}</span>
                            <ChevronDown aria-hidden="true" className="comp-seta" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Remover ${item.nome}`}
                            onClick={() => {
                              setItens((lista) => lista.filter((i) => i.id !== item.id));
                              setMensagem(`${item.nome} removido.`);
                            }}
                          >
                            <Trash2 size={16} aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                      {aberto && (
                        <div id={`comp-${item.id}-campos`}>
                          <ItemCampos
                            item={item}
                            tratamentos={tratamentos}
                            onChange={(parcial) =>
                              setItens((lista) =>
                                lista.map((i) => (i.id === item.id ? { ...i, ...parcial } : i)),
                              )
                            }
                          />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {erroStorage && (
            <p className="storage-warning" role="status">
              {storageErrorMessage(erroStorage.kind)} A lista continua funcionando, mas pode não
              ficar salva neste navegador.
            </p>
          )}

          {resultado.rows.length > 0 && (
            <>
              <section className="results-section" aria-labelledby="comp-resultado-titulo">
                <div className="results-heading">
                  <h2 id="comp-resultado-titulo">Total da lista</h2>
                  <span>Imposto por mês · hoje × {config.ano}</span>
                </div>
                <div className="result-grid result-grid-3" aria-live="polite">
                  <article className="result-card">
                    <div className="result-card-label">
                      <h3>Hoje</h3>
                    </div>
                    <strong>{brl(resultado.totalAntes)}</strong>
                    <div className="result-card-bottom">
                      <span>{resultado.rows.length} itens calculados</span>
                    </div>
                  </article>
                  <article className="result-card">
                    <div className="result-card-label">
                      <h3>Em {config.ano}</h3>
                    </div>
                    <strong>{brl(resultado.totalDepois)}</strong>
                    <div className="result-card-bottom">
                      <span>Mesmas quantidades</span>
                    </div>
                  </article>
                  <article
                    className={`result-card result-featured ${
                      resultado.variacaoTotal > QUASE_ZERO
                        ? "increased"
                        : resultado.variacaoTotal < -QUASE_ZERO
                          ? "decreased"
                          : ""
                    }`}
                  >
                    <div className="result-card-label">
                      <h3>Variação</h3>
                    </div>
                    <strong>
                      {sinal(resultado.variacaoTotal)}
                      {brl(resultado.variacaoTotal)}
                    </strong>
                    <div className="result-card-bottom">
                      <span>Sobre o imposto de hoje</span>
                      <b>
                        {resultado.totalAntes
                          ? `${sinal(resultado.variacaoTotal)}${percent(resultado.variacaoTotal / resultado.totalAntes)}`
                          : "—"}
                      </b>
                    </div>
                  </article>
                </div>
              </section>

              <section className="timeline-section" aria-labelledby="comp-ranking-titulo">
                <div className="results-heading">
                  <h2 id="comp-ranking-titulo">Ranking por variação mensal</h2>
                  <span>Até 10 itens em cada lista</span>
                </div>
                <div className="comp-rankings">
                  {(
                    [
                      [
                        "Maiores aumentos",
                        resultado.maioresAumentos,
                        "Nenhum item fica mais caro de imposto.",
                      ],
                      [
                        "Maiores reduções",
                        resultado.maioresReducoes,
                        "Nenhum item paga menos imposto.",
                      ],
                    ] as const
                  ).map(([titulo, lista, vazio]) => (
                    <div key={titulo} className="comp-ranking">
                      <h3>{titulo}</h3>
                      {lista.length === 0 ? (
                        <p className="field-hint">{vazio}</p>
                      ) : (
                        <ol>
                          {lista.map((linha) => (
                            <li key={idDaLinha(linha)}>
                              <span>{linha.nome}</span>
                              <Variacao valor={linha.variacaoMes} pct={linha.variacaoPct} />
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              <section className="timeline-section" aria-labelledby="comp-tabela-titulo">
                <div className="results-heading">
                  <h2 id="comp-tabela-titulo">Resultado por item</h2>
                  <span>Imposto por unidade e por mês</span>
                </div>
                <div
                  className="table-scroll"
                  tabIndex={0}
                  role="region"
                  aria-labelledby="comp-tabela-caption"
                >
                  <table>
                    <caption id="comp-tabela-caption" className="sr-only">
                      Imposto de cada item hoje e em {config.ano}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Item</th>
                        <th scope="col">Preço</th>
                        <th scope="col">Hoje (un.)</th>
                        <th scope="col">{config.ano} (un.)</th>
                        <th scope="col">Carga hoje</th>
                        <th scope="col">Carga {config.ano}</th>
                        <th scope="col">Variação no mês</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resultado.rows.map((linha) => (
                        <tr key={idDaLinha(linha)}>
                          <th scope="row">{linha.nome}</th>
                          <td>{brl(linha.preco)}</td>
                          <td>{brl(linha.antes)}</td>
                          <td>{brl(linha.depois)}</td>
                          <td>{percent(linha.cargaAntesPct)}</td>
                          <td>{percent(linha.cargaDepoisPct)}</td>
                          <td className="table-total">
                            {sinal(linha.variacaoMes)}
                            {brl(linha.variacaoMes)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="table-note">
                  {simples
                    ? `Hoje: DAS da faixa. Em ${config.ano}: o DAS${config.opcao === "Dentro do DAS" ? ", com IBS e CBS embutidos" : " sem a parte de PIS/Cofins, ICMS e ISS que sai, mais IBS e CBS por fora, já descontado o crédito do custo"}.`
                    : `Hoje: ICMS ou ISS, PIS/Cofins e IPI. Em ${config.ano}: a parte que ainda resta dos tributos atuais mais IBS e CBS, já descontado o crédito do custo.`}
                </p>
              </section>
            </>
          )}
        </>
      )}

      {ready && <AcoesSimulacao simulacao={{ tipo: "comparador", dados: estado }} />}
      <RodapeResultado dataReferencia={versao.data} />
    </>
  );
}
