import { useMemo } from "react";
import { CalendarDays, ShieldCheck } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccess } from "@/components/reforma/acesso/access-provider";
import { AccessForm } from "@/components/reforma/acesso/access-screen";
import { GraficoAnual } from "@/components/reforma/comum/grafico-anual";
import { RodapeResultado } from "@/components/reforma/comum/rodape-resultado";
import { AcoesSimulacao } from "@/components/reforma/historico/acoes-simulacao";
import { useAjustes } from "@/components/reforma/parametros/ajustes-provider";
import { canUseCore } from "@/config/products";
import { useEngine } from "@/hooks/use-engine";
import { useStoredState } from "@/hooks/use-stored-state";
import { indicePersonalizado, nomeCenario, type CenarioPersonalizado } from "@/lib/reforma/ajustes";
import { avisosDeElegibilidade } from "@/lib/reforma/avisos";
import { storageErrorMessage } from "@/lib/reforma/storage";
import { calculadoraStore } from "@/lib/reforma/stores";
import {
  anoComparacao,
  camposDoRegime,
  paraCalcInput,
  type AnoComparacao,
  type Entrada,
} from "@/lib/reforma/simulacao";
import { rotuloVersao } from "@/lib/reforma/versao";
import { AjustesAvancados } from "./ajustes-avancados";
import { ComoCalculamos } from "./como-calculamos";
import { EntradasCalculadora } from "./entradas";
import { CartoesResultado } from "./resultados";
import { SERIES_CALCULADORA, colunasDoGrafico } from "./series";
import { TabelaAnual } from "./tabela-anual";

const ID_TABELA = "calc-tabela-anual";

export function Calculator({ abrirAjustes = false }: { abrirAjustes?: boolean }) {
  const { products } = useAccess();
  if (!canUseCore(products))
    return (
      <>
        <div className="page-heading">
          <h1>Calculadora</h1>
        </div>
        <div className="construction-state">
          <ShieldCheck size={32} aria-hidden="true" />
          <h2>A Calculadora não está incluída nos códigos ativados</h2>
          <AccessForm additional />
        </div>
      </>
    );
  return <CalculadoraLiberada abrirAjustes={abrirAjustes} />;
}

function CalculadoraLiberada({ abrirAjustes }: { abrirAjustes: boolean }) {
  const {
    value: estado,
    setValue: setEstado,
    error: erroStorage,
    ready,
  } = useStoredState(calculadoraStore);
  const { ajustes, setAjustes } = useAjustes();
  const { engine, data, versao, cenario } = useEngine();

  const { entrada } = estado;
  const ano = anoComparacao(estado.ano);
  const setor = data.sectors.find((s) => s.name === entrada.setor) ?? data.sectors[0];
  const campos = camposDoRegime(entrada, setor, engine.params);
  const avisos = avisosDeElegibilidade(entrada, engine.params);

  const input = useMemo(
    () => paraCalcInput(entrada, data, engine.params),
    [entrada, data, engine.params],
  );
  const linhas = useMemo(() => engine.timeline(input), [engine, input]);
  const hoje = linhas.find((l) => l.ano === "HOJE") ?? engine.calc(input, "HOJE");
  const noAno = linhas.find((l) => l.ano === ano) ?? engine.calc(input, ano);
  const colunas = useMemo(() => colunasDoGrafico(linhas), [linhas]);

  const iPersonalizado = indicePersonalizado(data);
  const padraoPersonalizado = data.scenarios[iPersonalizado];
  const personalizado: CenarioPersonalizado = ajustes.personalizado ?? {
    cbs2728: padraoPersonalizado.cbs2728,
    cbs2933: padraoPersonalizado.cbs2933,
    ibsRef: padraoPersonalizado.ibsRef,
  };
  const notaCenario =
    cenario === iPersonalizado
      ? "Cenário personalizado: as alíquotas acima valem para esta calculadora e para a tela Parâmetros."
      : engine.scenario.note;

  const setEntrada = <K extends keyof Entrada>(chave: K, valor: Entrada[K]) =>
    setEstado((anterior) => ({ ...anterior, entrada: { ...anterior.entrada, [chave]: valor } }));
  const setAno = (novo: AnoComparacao) => setEstado((anterior) => ({ ...anterior, ano: novo }));

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">SEU CENÁRIO TRIBUTÁRIO</div>
          <h1>
            Calculadora <span>IBS e CBS</span>
          </h1>
          <p>Compare o imposto de hoje com cada ano da transição da reforma tributária.</p>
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
          <EntradasCalculadora
            entrada={entrada}
            ano={ano}
            data={data}
            setor={setor}
            campos={campos}
            avisos={avisos}
            onEntrada={setEntrada}
            onAno={setAno}
            cenario={cenario}
            indicePersonalizado={iPersonalizado}
            personalizado={personalizado}
            notaCenario={notaCenario}
            onCenario={(indice) => setAjustes((anterior) => ({ ...anterior, cenario: indice }))}
            onPersonalizado={(valor) =>
              setAjustes((anterior) => ({ ...anterior, personalizado: valor }))
            }
          />
          <AjustesAvancados
            avancado={entrada.avancado}
            onChange={(avancado) => setEntrada("avancado", avancado)}
            data={data}
            tratamentoDoSetor={setor?.treatment ?? data.treatments[0]?.name ?? ""}
            campos={campos}
            abertoInicial={abrirAjustes}
          />

          {erroStorage && (
            <p className="storage-warning" role="status">
              {storageErrorMessage(erroStorage.kind)} A simulação continua funcionando, mas pode não
              ficar salva neste navegador.
            </p>
          )}

          <section className="results-section" aria-labelledby="calc-resultado-titulo">
            <div className="results-heading">
              <h2 id="calc-resultado-titulo">Resultado da simulação</h2>
              <span>Valores mensais · hoje × {ano}</span>
            </div>
            <div aria-live="polite">
              <CartoesResultado hoje={hoje} noAno={noAno} ano={ano} entrada={entrada} />
            </div>
          </section>

          <section className="timeline-section" aria-labelledby="calc-evolucao-titulo">
            <div className="results-heading">
              <h2 id="calc-evolucao-titulo">Evolução ano a ano</h2>
              <span>Hoje → 2033</span>
            </div>
            <div className="calc-grafico-card">
              <GraficoAnual
                titulo="Imposto mensal por ano, de hoje a 2033"
                series={SERIES_CALCULADORA}
                colunas={colunas}
                receita={entrada.R}
                rotuloLinha="Carga efetiva (% do faturamento)"
                selecionada={String(ano)}
                onSelecionar={(chave) => {
                  const novo = Number(chave);
                  if (novo >= 2026 && novo <= 2033) setAno(novo as AnoComparacao);
                }}
                tabelaId={ID_TABELA}
              />
            </div>
            <TabelaAnual id={ID_TABELA} linhas={linhas} anoSelecionado={ano} />
            <p className="table-note">
              Tributos atuais e DAS = ICMS, ISS, IPI, PIS/Cofins e DAS, conforme o regime. No MEI e
              no Simples dentro do DAS, IBS e CBS estão embutidos no DAS.
            </p>
          </section>

          <ComoCalculamos
            engine={engine}
            ano={ano}
            input={input}
            resultado={noAno}
            setor={setor}
            nomeCenario={nomeCenario(engine.scenario)}
            rotuloVersao={rotuloVersao(versao)}
          />
        </>
      )}

      {ready && <AcoesSimulacao simulacao={{ tipo: "calculadora", dados: estado }} />}
      <RodapeResultado dataReferencia={versao.data} />
    </>
  );
}
