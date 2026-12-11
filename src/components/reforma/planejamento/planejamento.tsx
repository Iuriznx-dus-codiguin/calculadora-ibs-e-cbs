import { useMemo, useState } from "react";
import { ArrowDownToLine, BadgeCheck, CalendarDays, Scale, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { BarrasHorizontais } from "@/components/reforma/comum/barras-horizontais";
import { CampoDinheiro, CampoPercentual, CampoSelecao } from "@/components/reforma/comum/campos";
import { RodapeResultado } from "@/components/reforma/comum/rodape-resultado";
import { useEngine } from "@/hooks/use-engine";
import { useStoredState } from "@/hooks/use-stored-state";
import type { Engine } from "@/lib/reforma/engine";
import { brl, percent, sinal } from "@/lib/reforma/format";
import {
  paraPlanInput,
  planejamentoStore,
  type EstadoPlanejamento,
} from "@/lib/reforma/modulos/planejamento";
import { ANEXOS, ANOS_COMPARACAO, TIPOS_MEI } from "@/lib/reforma/simulacao";
import { storageErrorMessage } from "@/lib/reforma/storage";
import { calculadoraStore } from "@/lib/reforma/stores";
import { rotuloVersao } from "@/lib/reforma/versao";

const ID_TABELA = "plan-tabela-regimes";

type Plano = ReturnType<Engine["plan"]>;
type LinhaPlano = Plano["rows"][number];

/** Por que o regime não aparece no ranking: explica o limite do motor, não recalcula nada. */
function motivoIndisponivel(linha: LinhaPlano, params: Engine["params"]): string {
  switch (linha.key) {
    case "SD":
    case "SH":
      return `RBT12 acima do limite do Simples (${brl(params.limiteSimples)}).`;
    case "LP":
      return `Faturamento anual acima do limite do Presumido (${brl(params.limiteLucroPresumido)}).`;
    case "MEI":
      return `Faturamento acima do limite anual do MEI (${brl(params.limiteMei)}).`;
    default:
      return "Indisponível neste caso.";
  }
}

export function Planejamento() {
  const {
    value: estado,
    setValue: setEstado,
    ready,
    error: erroStorage,
  } = useStoredState(planejamentoStore);
  const { engine, data, versao } = useEngine();
  const [mensagem, setMensagem] = useState<string | null>(null);

  const input = useMemo(() => paraPlanInput(estado, data), [estado, data]);
  const plano = useMemo(() => engine.plan(input), [engine, input]);
  const setor = data.sectors.find((s) => s.name === input.setor);

  const set = <K extends keyof EstadoPlanejamento>(chave: K, valor: EstadoPlanejamento[K]) =>
    setEstado((anterior) => ({ ...anterior, [chave]: valor }));

  const usarCalculadora = () => {
    const lido = calculadoraStore.read();
    if (!lido.ok || lido.value === null) {
      setMensagem("Ainda não há uma simulação salva na Calculadora neste navegador.");
      return;
    }
    const { entrada } = lido.value;
    setEstado((anterior) => ({
      ...anterior,
      setor: entrada.setor,
      R: entrada.R,
      Cb: entrada.Cb,
      Cs: entrada.Cs,
      margem: entrada.margem,
      rbt12: entrada.rbt12,
      ipi: entrada.ipi,
      anexo: entrada.anexo,
      tipoMei: entrada.tipoMei,
    }));
    setMensagem(
      "Setor, faturamento, compras, margem, RBT12, anexo e atividade do MEI vieram da Calculadora. Confira a folha.",
    );
  };

  const disponiveis = plano.ranking;
  const indisponiveis = plano.rows.filter((r) => !r.disponivel);
  const melhor = plano.melhor;
  const fr = plano.fatorRBloco;

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">MÓDULO · REGIMES</div>
          <h1>
            Planejamento <span>tributário</span>
          </h1>
          <p>Compare Simples, Presumido, Real e MEI no seu caso e veja o regime de menor carga.</p>
        </div>
        <span className="reference-date">
          <CalendarDays size={15} aria-hidden="true" /> Parâmetros {rotuloVersao(versao)}
        </span>
      </div>

      {!ready ? (
        <div className="calc-carregando" role="status" aria-label="Carregando a simulação">
          <Skeleton className="h-[420px] w-full" />
        </div>
      ) : (
        <>
          <section className="calculator-input" aria-labelledby="plan-dados-titulo">
            <div className="section-heading">
              <span className="section-icon" aria-hidden="true">
                <Scale size={18} />
              </span>
              <h2 id="plan-dados-titulo">Dados da empresa</h2>
              <span className="section-caption">Valores mensais, em reais</span>
            </div>
            <div className="calc-grupo">
              <CampoSelecao
                id="plan-setor"
                rotulo="Setor de atividade"
                valor={input.setor}
                onChange={(valor) => set("setor", valor)}
                opcoes={data.sectors.map((s) => ({ valor: s.name, rotulo: s.name }))}
                dica={setor?.note}
                className="calc-campo-largo"
              />
              <CampoDinheiro
                id="plan-faturamento"
                rotulo="Faturamento mensal"
                valor={estado.R}
                onChange={(valor) => set("R", valor)}
              />
              <CampoDinheiro
                id="plan-rbt12"
                rotulo="Receita bruta dos últimos 12 meses (RBT12)"
                valor={estado.rbt12}
                onChange={(valor) => set("rbt12", valor)}
                dica="Define a faixa do Simples, o Fator R e quem cabe no MEI."
              />
              <CampoDinheiro
                id="plan-folha"
                rotulo="Folha de salários mensal"
                valor={estado.folha}
                onChange={(valor) => set("folha", valor)}
                dica="Salários e pró-labore. Entra no Fator R e nos encargos sobre a folha."
              />
              <CampoDinheiro
                id="plan-compras-bens"
                rotulo="Compras de bens com crédito"
                valor={estado.Cb}
                onChange={(valor) => set("Cb", valor)}
              />
              <CampoDinheiro
                id="plan-compras-servicos"
                rotulo="Compras de serviços com crédito"
                valor={estado.Cs}
                onChange={(valor) => set("Cs", valor)}
              />
              <CampoPercentual
                id="plan-margem"
                rotulo="Margem de lucro"
                valor={estado.margem}
                onChange={(valor) => set("margem", valor ?? 0)}
                dica="Lucro antes de IRPJ e CSLL, em % do faturamento. Usada no Lucro Real."
              />
              <CampoPercentual
                id="plan-ipi"
                rotulo="IPI médio sobre o faturamento"
                valor={estado.ipi}
                onChange={(valor) => set("ipi", valor ?? 0)}
                dica="Só para indústria ou importador. Deixe 0 se não paga IPI."
              />
            </div>

            <div className="calc-bloco">
              <h3 className="calc-bloco-titulo">Simples Nacional e MEI</h3>
              <div className="calc-grupo">
                <div className="field plan-fator-r">
                  <div className="plan-switch">
                    <Switch
                      id="plan-fator-r"
                      checked={estado.fatorR}
                      onCheckedChange={(valor) => set("fatorR", valor)}
                      aria-describedby="plan-fator-r-dica"
                    />
                    <label htmlFor="plan-fator-r">Atividade sujeita ao Fator R</label>
                  </div>
                  <p id="plan-fator-r-dica" className="field-hint">
                    Serviços que ficam no Anexo III com folha de pelo menos 28% da receita, e no V
                    abaixo disso.
                  </p>
                </div>
                <CampoSelecao
                  id="plan-anexo"
                  rotulo="Anexo do Simples"
                  valor={estado.fatorR ? plano.anexo : estado.anexo}
                  onChange={(valor) => set("anexo", valor)}
                  opcoes={ANEXOS.map((valor) => ({ valor, rotulo: `Anexo ${valor}` }))}
                  desabilitado={estado.fatorR}
                  dica={
                    estado.fatorR
                      ? `Definido pelo Fator R: folha de ${percent(plano.fatorR)} da receita → Anexo ${plano.anexo}.`
                      : undefined
                  }
                />
                <CampoSelecao
                  id="plan-tipo-mei"
                  rotulo="Atividade, se fosse MEI"
                  valor={estado.tipoMei}
                  onChange={(valor) => set("tipoMei", valor)}
                  opcoes={TIPOS_MEI.map((valor) => ({ valor, rotulo: valor }))}
                />
                <CampoSelecao
                  id="plan-ano"
                  rotulo="Comparar hoje com o ano"
                  valor={estado.ano}
                  onChange={(valor) => set("ano", valor)}
                  opcoes={ANOS_COMPARACAO.map((valor) => ({ valor, rotulo: String(valor) }))}
                />
              </div>
            </div>
            <div className="modulo-acoes-linha">
              <Button type="button" variant="outline" onClick={usarCalculadora}>
                <ArrowDownToLine aria-hidden="true" /> Usar dados da Calculadora
              </Button>
              {mensagem && (
                <p className="field-hint" role="status">
                  {mensagem}
                </p>
              )}
            </div>
          </section>

          {erroStorage && (
            <p className="storage-warning" role="status">
              {storageErrorMessage(erroStorage.kind)} A simulação continua funcionando, mas pode não
              ficar salva neste navegador.
            </p>
          )}

          <section className="results-section" aria-labelledby="plan-resultado-titulo">
            <div className="results-heading">
              <h2 id="plan-resultado-titulo">Regimes comparados</h2>
              <span>Imposto mensal · hoje × {estado.ano}</span>
            </div>

            {melhor ? (
              <div className="plan-destaque" aria-live="polite">
                <BadgeCheck size={22} aria-hidden="true" />
                <div>
                  <span>Menor carga em {estado.ano}</span>
                  <strong>{melhor.nome}</strong>
                  <p>
                    {brl(melhor.totalAno)} por mês, {percent(melhor.carga)} do faturamento.
                    {disponiveis[1] && (
                      <>
                        {" "}
                        {brl(disponiveis[1].totalAno - melhor.totalAno)} a menos que o segundo
                        colocado ({disponiveis[1].nome}).
                      </>
                    )}
                  </p>
                </div>
              </div>
            ) : (
              <div className="modulo-vazio" role="status">
                <Scale size={28} aria-hidden="true" />
                <h2>Nenhum regime disponível</h2>
                <p>Confira o faturamento e o RBT12 informados.</p>
              </div>
            )}

            {disponiveis.length > 0 && (
              <div className="calc-grafico-card">
                <BarrasHorizontais
                  titulo={`Imposto mensal em ${estado.ano}, por regime disponível`}
                  tabelaId={ID_TABELA}
                  barras={disponiveis.map((r) => ({
                    chave: r.key,
                    rotulo: r.nome,
                    valor: r.totalAno,
                    detalhe: `${percent(r.carga)} do faturamento`,
                    selo: r === melhor ? "Menor carga" : undefined,
                  }))}
                />
              </div>
            )}

            <div
              className="table-scroll"
              tabIndex={0}
              role="region"
              aria-labelledby={`${ID_TABELA}-titulo`}
            >
              <table id={ID_TABELA}>
                <caption id={`${ID_TABELA}-titulo`} className="sr-only">
                  Imposto mensal por regime, hoje e em {estado.ano}, do menor para o maior
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Regime</th>
                    <th scope="col">Hoje</th>
                    <th scope="col">{estado.ano}</th>
                    <th scope="col">Variação</th>
                    <th scope="col">Carga em {estado.ano}</th>
                  </tr>
                </thead>
                <tbody>
                  {disponiveis.map((r) => (
                    <tr key={r.key} className={r === melhor ? "selected-year" : undefined}>
                      <th scope="row">
                        {r.nome}
                        {r === melhor && <span className="selected-label">menor carga</span>}
                      </th>
                      <td>{brl(r.totalHoje)}</td>
                      <td className="table-total">{brl(r.totalAno)}</td>
                      <td>
                        {sinal(r.delta)}
                        {brl(r.delta)} ({sinal(r.deltaPct)}
                        {percent(r.deltaPct)})
                      </td>
                      <td>{percent(r.carga)}</td>
                    </tr>
                  ))}
                  {indisponiveis.map((r) => (
                    <tr key={r.key} className="is-indisponivel">
                      <th scope="row">
                        {r.nome}
                        <span className="tabela-subtexto">
                          {motivoIndisponivel(r, engine.params)}
                        </span>
                      </th>
                      <td colSpan={4}>Fora do ranking</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="table-note">
              Lucro Presumido, Lucro Real e o Anexo IV do Simples incluem {brl(plano.encargos)} por
              mês de encargos sobre a folha ({percent(engine.params.encargos, 0)}). Nos outros
              anexos do Simples, a contribuição patronal já está no DAS; no MEI, o valor é fixo.
            </p>
          </section>

          {fr.aplicavel && (
            <section className="timeline-section" aria-labelledby="plan-fator-r-titulo">
              <div className="results-heading">
                <h2 id="plan-fator-r-titulo">Fator R</h2>
                <span>Folha ÷ receita dos últimos 12 meses</span>
              </div>
              <div className="plan-fator-r-bloco">
                <Users size={22} aria-hidden="true" />
                <div>
                  <dl className="plan-fatos">
                    <div>
                      <dt>Fator R atual</dt>
                      <dd>{percent(fr.fatorAtual)}</dd>
                    </div>
                    <div>
                      <dt>Mínimo para o Anexo III</dt>
                      <dd>28%</dd>
                    </div>
                    <div>
                      <dt>DAS no Anexo V</dt>
                      <dd>{brl(fr.dasAnexoV)}</dd>
                    </div>
                    <div>
                      <dt>DAS no Anexo III</dt>
                      <dd>{brl(fr.dasAnexoIII)}</dd>
                    </div>
                  </dl>
                  {fr.jaNoAnexoIII ? (
                    <p className="plan-conclusao is-boa">
                      Sua folha já garante o Anexo III. Mantendo a folha acima de{" "}
                      {brl(fr.folhaNecessaria)} por mês, você continua economizando{" "}
                      {brl(fr.economiaDas)} de DAS por mês em relação ao Anexo V.
                    </p>
                  ) : (
                    <p className={`plan-conclusao ${fr.saldo > 0 ? "is-boa" : ""}`}>
                      Para chegar a 28%, a folha precisa ir a {brl(fr.folhaNecessaria)} por mês (
                      {brl(fr.aumentoFolha)} a mais). O DAS cairia {brl(fr.economiaDas)} por mês.{" "}
                      {fr.saldo > 0
                        ? `A economia supera o aumento da folha em ${brl(fr.saldo)} por mês: vale avaliar com seu contador.`
                        : `O aumento da folha custa ${brl(-fr.saldo)} a mais que a economia: não compensa só pelo DAS.`}
                    </p>
                  )}
                  <p className="table-note">
                    A conta compara o aumento da folha com a economia no DAS. Não inclui FGTS,
                    férias, 13º nem o IRPF sobre o pró-labore extra.
                  </p>
                </div>
              </div>
            </section>
          )}
        </>
      )}

      <RodapeResultado dataReferencia={versao.data} />
    </>
  );
}
