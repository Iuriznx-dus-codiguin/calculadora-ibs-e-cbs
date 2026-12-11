import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownToLine,
  CalendarDays,
  Landmark,
  ReceiptText,
  RotateCcw,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CampoDinheiro,
  CampoNumero,
  CampoPercentual,
  CampoSelecao,
} from "@/components/reforma/comum/campos";
import { BarrasHorizontais } from "@/components/reforma/comum/barras-horizontais";
import { RodapeResultado } from "@/components/reforma/comum/rodape-resultado";
import { AcoesSimulacao } from "@/components/reforma/historico/acoes-simulacao";
import { SomaPercentual } from "@/components/reforma/comum/soma-percentual";
import { useEngine } from "@/hooks/use-engine";
import { useStoredState } from "@/hooks/use-stored-state";
import { brl, percent } from "@/lib/reforma/format";
import {
  ANOS_SPLIT,
  MIX_PADRAO,
  mixSplitValido,
  paraSplitInput,
  splitStore,
  type EstadoSplit,
  type LinhaMeio,
} from "@/lib/reforma/modulos/split";
import { storageErrorMessage } from "@/lib/reforma/storage";
import { calculadoraStore } from "@/lib/reforma/stores";
import { rotuloVersao } from "@/lib/reforma/versao";

const ID_TABELA_MODELOS = "split-tabela-modelos";

type ChaveModelo = "bruta" | "liquida" | "personalizado" | "semRetencao";

const MODELOS: { chave: ChaveModelo; nome: string; descricao: (cr: number) => string }[] = [
  {
    chave: "bruta",
    nome: "Retenção bruta",
    descricao: () =>
      "Retém o IBS e a CBS cheios de cada venda; o crédito das compras volta depois.",
  },
  {
    chave: "liquida",
    nome: "Retenção líquida",
    descricao: () => "Retém só o que sobra depois de abater o crédito das compras.",
  },
  {
    chave: "personalizado",
    nome: "Personalizada",
    descricao: (cr) => `Abate ${percent(cr, 0)} do crédito das compras na hora da retenção.`,
  },
  {
    chave: "semRetencao",
    nome: "Sem retenção",
    descricao: () => "O imposto é pago pela apuração, como hoje: nada fica preso no recebimento.",
  },
];

export function SplitPayment() {
  const {
    value: estado,
    setValue: setEstado,
    ready,
    error: erroStorage,
  } = useStoredState(splitStore);
  const { engine, data, versao } = useEngine();
  const [mensagem, setMensagem] = useState<string | null>(null);

  const mixOk = mixSplitValido(estado.mix);
  const input = useMemo(() => paraSplitInput(estado, data), [estado, data]);
  const resultado = useMemo(() => (mixOk ? engine.split(input) : null), [engine, input, mixOk]);

  const set = <K extends keyof EstadoSplit>(chave: K, valor: EstadoSplit[K]) =>
    setEstado((anterior) => ({ ...anterior, [chave]: valor }));
  const setLinha = (indice: number, parcial: Partial<LinhaMeio>) =>
    setEstado((anterior) => ({
      ...anterior,
      mix: anterior.mix.map((l, i) => (i === indice ? { ...l, ...parcial } : l)),
    }));

  const usarCalculadora = () => {
    const lido = calculadoraStore.read();
    if (!lido.ok || lido.value === null) {
      setMensagem("Ainda não há uma simulação salva na Calculadora neste navegador.");
      return;
    }
    const { entrada } = lido.value;
    const setor = data.sectors.find((s) => s.name === entrada.setor);
    setEstado((anterior) => ({
      ...anterior,
      R: entrada.R,
      C: entrada.Cb + entrada.Cs,
      tratamento: setor?.treatment ?? anterior.tratamento,
    }));
    setMensagem(
      "Faturamento, compras (bens + serviços) e o tratamento do setor foram copiados da Calculadora.",
    );
  };

  const tratamentos = data.treatments.map((t) => ({ valor: t.name, rotulo: t.name }));
  const pctNoSplit = estado.mix.filter((l) => l.split).reduce((a, l) => a + l.pct, 0);

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">MÓDULO · CAIXA</div>
          <h1>
            Split <span>payment</span>
          </h1>
          <p>
            Quanto do seu caixa fica retido no recebimento e quanto isso custa em capital de giro.
          </p>
        </div>
        <span className="reference-date">
          <CalendarDays size={15} aria-hidden="true" /> Parâmetros {rotuloVersao(versao)}
        </span>
      </div>

      <p className="modulo-aviso-fixo" role="note">
        <AlertTriangle size={18} aria-hidden="true" />
        <span>
          <strong>Prazos e modelos ainda dependem de regulamentação.</strong> Não há data oficial
          para o split payment começar, e o modelo de retenção (bruta, líquida ou outro) ainda será
          definido. Use esta simulação para dimensionar o efeito no caixa, não como regra
          definitiva.
        </span>
      </p>

      {!ready ? (
        <div className="calc-carregando" role="status" aria-label="Carregando a simulação">
          <Skeleton className="h-[420px] w-full" />
        </div>
      ) : (
        <>
          <section className="calculator-input" aria-labelledby="split-dados-titulo">
            <div className="section-heading">
              <span className="section-icon" aria-hidden="true">
                <Wallet size={18} />
              </span>
              <h2 id="split-dados-titulo">Dados da simulação</h2>
              <span className="section-caption">Valores mensais, em reais</span>
            </div>
            <div className="calc-grupo">
              <CampoDinheiro
                id="split-faturamento"
                rotulo="Faturamento mensal"
                valor={estado.R}
                onChange={(valor) => set("R", valor)}
              />
              <CampoDinheiro
                id="split-compras"
                rotulo="Compras com crédito de IBS e CBS"
                valor={estado.C}
                onChange={(valor) => set("C", valor)}
                dica="Bens e serviços comprados com nota, que geram crédito."
              />
              <CampoSelecao
                id="split-tratamento"
                rotulo="Tratamento das suas vendas"
                valor={input.tratamento}
                onChange={(valor) => set("tratamento", valor)}
                opcoes={tratamentos}
                className="calc-campo-largo"
              />
              <CampoSelecao
                id="split-ano"
                rotulo="Ano"
                valor={estado.ano}
                onChange={(valor) => set("ano", valor)}
                opcoes={ANOS_SPLIT.map((valor) => ({ valor, rotulo: String(valor) }))}
                dica="O IBS e a CBS passam a ser cobrados de fato em 2027."
              />
            </div>
            <div className="calc-bloco">
              <h3 className="calc-bloco-titulo">Prazos e custo do dinheiro</h3>
              <div className="calc-grupo">
                <CampoNumero
                  id="split-prazo-hoje"
                  rotulo="Dias até recolher o imposto hoje"
                  valor={estado.prazoRecHoje}
                  onChange={(valor) => set("prazoRecHoje", valor)}
                  unidade="dias"
                  maximo={365}
                  dica="Da venda até a guia ser paga. Venda no mês e guia no mês seguinte dá cerca de 40 dias."
                />
                <CampoNumero
                  id="split-dias-credito"
                  rotulo="Dias até o crédito voltar ao caixa"
                  valor={estado.diasCredito}
                  onChange={(valor) => set("diasCredito", valor)}
                  unidade="dias"
                  maximo={365}
                  dica="Prazo para devolver ou compensar o crédito que não foi abatido na retenção."
                />
                <CampoPercentual
                  id="split-taxa"
                  rotulo="Custo do capital de giro, ao mês"
                  valor={estado.taxaMes}
                  onChange={(valor) => set("taxaMes", valor ?? 0)}
                  maximo={0.2}
                  dica="Juros de capital de giro ou antecipação que você pagaria para cobrir o caixa."
                />
                <CampoPercentual
                  id="split-cr"
                  rotulo="Modelo personalizado: crédito abatido na retenção"
                  valor={estado.crPersonalizado}
                  onChange={(valor) => set("crPersonalizado", valor ?? 0)}
                  dica="0% equivale à retenção bruta; 100%, à líquida."
                />
              </div>
            </div>
            <div className="modulo-acoes-linha">
              <Button type="button" variant="outline" onClick={usarCalculadora}>
                <ArrowDownToLine aria-hidden="true" /> Usar faturamento e compras da Calculadora
              </Button>
              {mensagem && (
                <p className="field-hint" role="status">
                  {mensagem}
                </p>
              )}
            </div>
          </section>

          <section className="calculator-input" aria-labelledby="split-mix-titulo">
            <div className="section-heading">
              <span className="section-icon" aria-hidden="true">
                <ReceiptText size={18} />
              </span>
              <h2 id="split-mix-titulo">Como você recebe</h2>
              <span className="section-caption">Parte das vendas e prazo de cada meio</span>
            </div>
            <div className="split-mix" role="group" aria-labelledby="split-mix-titulo">
              <div className="split-mix-cabecalho" aria-hidden="true">
                <span>Meio de pagamento</span>
                <span>Parte das vendas</span>
                <span>Prazo para receber</span>
                <span>Passa pelo split</span>
              </div>
              {estado.mix.map((linha, indice) => (
                <div key={linha.meio} className="split-mix-linha">
                  <span className="split-mix-meio" id={`split-meio-${indice}`}>
                    {linha.meio}
                  </span>
                  <CampoPercentual
                    id={`split-pct-${indice}`}
                    rotulo={
                      <>
                        Parte das vendas<span className="sr-only"> em {linha.meio}</span>
                      </>
                    }
                    valor={linha.pct}
                    onChange={(valor) => setLinha(indice, { pct: valor ?? 0 })}
                  />
                  <CampoNumero
                    id={`split-prazo-${indice}`}
                    rotulo={
                      <>
                        Prazo para receber<span className="sr-only"> em {linha.meio}</span>
                      </>
                    }
                    valor={linha.prazo}
                    onChange={(valor) => setLinha(indice, { prazo: valor })}
                    unidade="dias"
                    maximo={365}
                  />
                  <label className="split-mix-check">
                    <input
                      type="checkbox"
                      checked={linha.split}
                      onChange={(e) => setLinha(indice, { split: e.target.checked })}
                    />
                    <span>
                      Passa pelo split<span className="sr-only"> ({linha.meio})</span>
                    </span>
                  </label>
                </div>
              ))}
            </div>
            <SomaPercentual
              valores={estado.mix.map((l) => l.pct)}
              rotulo="Soma das vendas"
              consequencia="até lá, o resultado fica oculto."
            />
            <div className="modulo-acoes-linha">
              <Button
                type="button"
                variant="ghost"
                onClick={() => set("mix", structuredClone(MIX_PADRAO))}
              >
                <RotateCcw aria-hidden="true" /> Voltar ao mix padrão
              </Button>
              <span className="field-hint">
                Dinheiro em espécie não passa pelo split. {percent(pctNoSplit, 0)} das vendas
                passam.
              </span>
            </div>
          </section>

          {erroStorage && (
            <p className="storage-warning" role="status">
              {storageErrorMessage(erroStorage.kind)} A simulação continua funcionando, mas pode não
              ficar salva neste navegador.
            </p>
          )}

          {resultado === null ? (
            <div className="modulo-vazio" role="status">
              <ReceiptText size={28} aria-hidden="true" />
              <h2>Ajuste o mix de recebimento</h2>
              <p>As partes das vendas precisam somar 100% para o resultado aparecer.</p>
            </div>
          ) : (
            <>
              <section className="results-section" aria-labelledby="split-resultado-titulo">
                <div className="results-heading">
                  <h2 id="split-resultado-titulo">IBS e CBS no ano de {estado.ano}</h2>
                  <span>Valores mensais</span>
                </div>
                <div className="result-grid result-grid-3" aria-live="polite">
                  <article className="result-card">
                    <div className="result-card-label">
                      <h3>IBS e CBS das vendas</h3>
                      <ReceiptText size={18} aria-hidden="true" />
                    </div>
                    <strong>{brl(resultado.deb)}</strong>
                    <div className="result-card-bottom">
                      <span>Peso no preço de venda</span>
                      <b>{percent(resultado.tax)}</b>
                    </div>
                  </article>
                  <article className="result-card">
                    <div className="result-card-label">
                      <h3>Crédito das compras</h3>
                      <Landmark size={18} aria-hidden="true" />
                    </div>
                    <strong>{brl(resultado.cred)}</strong>
                    <div className="result-card-bottom">
                      <span>Imposto líquido do mês</span>
                      <b>{brl(resultado.liquido)}</b>
                    </div>
                  </article>
                  <article className="result-card result-featured">
                    <div className="result-card-label">
                      <h3>Retido no recebimento</h3>
                      <Wallet size={18} aria-hidden="true" />
                    </div>
                    <strong>{brl(resultado.retTotal)}</strong>
                    <div className="result-card-bottom">
                      <span>Na retenção bruta, por mês</span>
                      <b>{percent(pctNoSplit, 0)} das vendas</b>
                    </div>
                  </article>
                </div>
              </section>

              <section className="timeline-section" aria-labelledby="split-modelos-titulo">
                <div className="results-heading">
                  <h2 id="split-modelos-titulo">Comparação dos modelos</h2>
                  <span>Custo a {percent(estado.taxaMes)} ao mês</span>
                </div>
                <div className="calc-grafico-card">
                  <BarrasHorizontais
                    titulo="Capital de giro preso no caixa, por modelo"
                    tabelaId={ID_TABELA_MODELOS}
                    barras={MODELOS.map((m) => ({
                      chave: m.chave,
                      rotulo: m.nome,
                      valor: resultado.modelos[m.chave].capitalGiro,
                      detalhe: `Custo de ${brl(resultado.modelos[m.chave].custoMes)} por mês`,
                    }))}
                  />
                </div>
                <div
                  className="table-scroll"
                  tabIndex={0}
                  role="region"
                  aria-labelledby={`${ID_TABELA_MODELOS}-titulo`}
                >
                  <table id={ID_TABELA_MODELOS}>
                    <caption id={`${ID_TABELA_MODELOS}-titulo`} className="sr-only">
                      Retenção, capital de giro e custo de cada modelo de split payment em{" "}
                      {estado.ano}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Modelo</th>
                        <th scope="col">Retenção mensal</th>
                        <th scope="col">Capital de giro</th>
                        <th scope="col">Custo por mês</th>
                        <th scope="col">Custo por ano</th>
                        <th scope="col">% do faturamento</th>
                      </tr>
                    </thead>
                    <tbody>
                      {MODELOS.map((m) => {
                        const r = resultado.modelos[m.chave];
                        return (
                          <tr key={m.chave}>
                            <th scope="row">
                              {m.nome}
                              <span className="tabela-subtexto">
                                {m.descricao(estado.crPersonalizado)}
                              </span>
                            </th>
                            <td>{brl(r.retencao)}</td>
                            <td className="table-total">{brl(r.capitalGiro)}</td>
                            <td>{brl(r.custoMes)}</td>
                            <td>{brl(r.custoAno)}</td>
                            <td>{percent(r.pctFat, 2)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="table-note">
                  Capital de giro = valor retido × (dias até recolher hoje − prazo do meio) ÷ 30,
                  mais o crédito que espera {estado.diasCredito} dias para voltar. Valor negativo
                  indica folga a favor: o meio recebe depois do prazo de recolhimento de hoje.
                </p>
              </section>

              <section className="timeline-section" aria-labelledby="split-meios-titulo">
                <div className="results-heading">
                  <h2 id="split-meios-titulo">Por meio de pagamento</h2>
                  <span>Retenção bruta, valores mensais</span>
                </div>
                <div
                  className="table-scroll"
                  tabIndex={0}
                  role="region"
                  aria-labelledby="split-tabela-meios-titulo"
                >
                  <table>
                    <caption id="split-tabela-meios-titulo" className="sr-only">
                      Vendas, imposto e retenção por meio de pagamento em {estado.ano}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Meio</th>
                        <th scope="col">Vendas</th>
                        <th scope="col">IBS e CBS</th>
                        <th scope="col">Retido</th>
                        <th scope="col">Prazo</th>
                        <th scope="col">Capital de giro</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resultado.linhas.map((l) => (
                        <tr key={l.meio}>
                          <th scope="row">
                            {l.meio}
                            {!l.split && <span className="tabela-subtexto">fora do split</span>}
                          </th>
                          <td>{brl(l.venda)}</td>
                          <td>{brl(l.debito)}</td>
                          <td>{brl(l.retido)}</td>
                          <td>{l.prazo === 1 ? "1 dia" : `${l.prazo} dias`}</td>
                          <td className="table-total">{brl(l.capital)}</td>
                        </tr>
                      ))}
                      <tr className="tabela-rodape">
                        <th scope="row">Total</th>
                        <td>{brl(resultado.linhas.reduce((a, l) => a + l.venda, 0))}</td>
                        <td>{brl(resultado.deb)}</td>
                        <td>{brl(resultado.retTotal)}</td>
                        <td aria-label="sem total">—</td>
                        <td className="table-total">{brl(resultado.capitalBase)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </>
      )}

      {ready && <AcoesSimulacao simulacao={{ tipo: "split", dados: estado }} />}
      <RodapeResultado dataReferencia={versao.data} />
    </>
  );
}
