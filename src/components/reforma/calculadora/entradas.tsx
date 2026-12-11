import { AlertTriangle, Calculator as CalculatorIcon, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CampoDinheiro, CampoPercentual, CampoSelecao } from "@/components/reforma/comum/campos";
import type { AvisoElegibilidade } from "@/lib/reforma/avisos";
import type { RFData, Sector } from "@/lib/reforma/engine";
import { nomeCenario, type CenarioPersonalizado } from "@/lib/reforma/ajustes";
import { numero, percent } from "@/lib/reforma/format";
import {
  ANEXOS,
  ANOS_COMPARACAO,
  OPCOES_SIMPLES,
  REGIMES,
  TIPOS_MEI,
  type AnoComparacao,
  type CamposDoRegime,
  type Entrada,
} from "@/lib/reforma/simulacao";

const idAviso = (aviso: AvisoElegibilidade) => `calc-aviso-${aviso.id}`;

const rotuloRegime = (regime: Entrada["regime"]) =>
  regime === "Autônomo (Pessoa Física)" ? "Autônomo (PF)" : regime;

function AvisoCampo({ aviso }: { aviso: AvisoElegibilidade }) {
  const Icone = aviso.nivel === "alerta" ? AlertTriangle : Info;
  return (
    <p id={idAviso(aviso)} className={`aviso-campo is-${aviso.nivel}`}>
      <Icone size={16} aria-hidden="true" />
      <span>{aviso.texto}</span>
    </p>
  );
}

interface Props {
  entrada: Entrada;
  ano: AnoComparacao;
  data: RFData;
  setor: Sector | undefined;
  campos: CamposDoRegime;
  avisos: AvisoElegibilidade[];
  onEntrada: <K extends keyof Entrada>(chave: K, valor: Entrada[K]) => void;
  onAno: (ano: AnoComparacao) => void;
  cenario: number;
  indicePersonalizado: number;
  personalizado: CenarioPersonalizado;
  notaCenario: string;
  onCenario: (indice: number) => void;
  onPersonalizado: (valor: CenarioPersonalizado) => void;
}

export function EntradasCalculadora({
  entrada,
  ano,
  data,
  setor,
  campos,
  avisos,
  onEntrada,
  onAno,
  cenario,
  indicePersonalizado,
  personalizado,
  notaCenario,
  onCenario,
  onPersonalizado,
}: Props) {
  const avisosDe = (campo: AvisoElegibilidade["campo"]) => avisos.filter((a) => a.campo === campo);
  const idsAvisos = (campo: AvisoElegibilidade["campo"]) => avisosDe(campo).map(idAviso);
  const mostrarTributosHoje = campos.icms || campos.iss || campos.ipi;

  return (
    <section className="calculator-input" aria-labelledby="calc-dados-titulo">
      <div className="section-heading">
        <span className="section-icon" aria-hidden="true">
          <CalculatorIcon size={18} />
        </span>
        <h2 id="calc-dados-titulo">Dados da simulação</h2>
        <span className="section-caption">Valores mensais, em reais</span>
      </div>

      <fieldset className="field regime-field">
        <legend className="calc-legenda">Regime tributário</legend>
        <div className="regime-chips">
          {REGIMES.map((regime) => (
            <Button
              key={regime}
              type="button"
              variant="regime"
              aria-pressed={entrada.regime === regime}
              onClick={() => onEntrada("regime", regime)}
            >
              {rotuloRegime(regime)}
            </Button>
          ))}
        </div>
      </fieldset>

      <div className="calc-grupo">
        <CampoSelecao
          id="calc-setor"
          rotulo="Setor de atividade"
          valor={setor?.name ?? entrada.setor}
          onChange={(valor) => onEntrada("setor", valor)}
          opcoes={data.sectors.map((s) => ({ valor: s.name, rotulo: s.name }))}
          dica={setor?.note}
          className="calc-campo-largo"
        />
        <div className="calc-campo-com-aviso">
          <CampoDinheiro
            id="calc-faturamento"
            rotulo="Faturamento mensal"
            valor={entrada.R}
            onChange={(valor) => onEntrada("R", valor)}
            descritoPor={idsAvisos("R")}
          />
          {avisosDe("R").map((aviso) => (
            <AvisoCampo key={aviso.id} aviso={aviso} />
          ))}
        </div>

        {campos.simples && (
          <>
            <div className="calc-campo-com-aviso">
              <CampoDinheiro
                id="calc-rbt12"
                rotulo="Receita bruta dos últimos 12 meses (RBT12)"
                valor={entrada.rbt12}
                onChange={(valor) => onEntrada("rbt12", valor)}
                descritoPor={idsAvisos("rbt12")}
              />
              {avisosDe("rbt12").map((aviso) => (
                <AvisoCampo key={aviso.id} aviso={aviso} />
              ))}
            </div>
            <CampoSelecao
              id="calc-anexo"
              rotulo="Anexo do Simples"
              valor={entrada.anexo}
              onChange={(valor) => onEntrada("anexo", valor)}
              opcoes={ANEXOS.map((valor) => ({ valor, rotulo: `Anexo ${valor}` }))}
            />
            <CampoSelecao
              id="calc-opcao"
              rotulo="Forma de recolher IBS e CBS (a partir de 2027)"
              valor={entrada.opcao}
              onChange={(valor) => onEntrada("opcao", valor)}
              opcoes={OPCOES_SIMPLES.map((valor) => ({
                valor,
                rotulo:
                  valor === "Dentro do DAS" ? "Dentro do DAS" : "Por fora do DAS (regime regular)",
              }))}
              dica={
                campos.simplesForaDoSublimite
                  ? "Acima do sublimite, ICMS e ISS já saem do DAS; IBS e CBS são calculados pelo regime regular."
                  : "Por fora, o cliente empresa aproveita crédito integral; dentro do DAS, o crédito é menor."
              }
            />
          </>
        )}

        {campos.mei && (
          <CampoSelecao
            id="calc-tipo-mei"
            rotulo="Atividade do MEI"
            valor={entrada.tipoMei}
            onChange={(valor) => onEntrada("tipoMei", valor)}
            opcoes={TIPOS_MEI.map((valor) => ({ valor, rotulo: valor }))}
          />
        )}

        {campos.margem && (
          <CampoPercentual
            id="calc-margem"
            rotulo="Margem de lucro"
            valor={entrada.margem}
            onChange={(valor) => onEntrada("margem", valor ?? 0)}
            dica="Lucro antes de IRPJ e CSLL, em % do faturamento."
          />
        )}
      </div>

      {campos.compras && (
        <div className="calc-bloco">
          <h3 className="calc-bloco-titulo">Compras que geram crédito</h3>
          <div className="calc-grupo">
            <CampoDinheiro
              id="calc-compras-bens"
              rotulo="Compras de bens com crédito"
              valor={entrada.Cb}
              onChange={(valor) => onEntrada("Cb", valor)}
              dica="Mercadorias, insumos e materiais comprados com nota."
            />
            <CampoDinheiro
              id="calc-compras-servicos"
              rotulo="Compras de serviços com crédito"
              valor={entrada.Cs}
              onChange={(valor) => onEntrada("Cs", valor)}
              dica={
                entrada.regime === "Autônomo (Pessoa Física)"
                  ? "Só contam se o faturamento anual passar do limite do autônomo."
                  : "Serviços de terceiros, aluguel, softwares. A folha de salários não gera crédito."
              }
            />
          </div>
        </div>
      )}

      {mostrarTributosHoje && (
        <div className="calc-bloco">
          <h3 className="calc-bloco-titulo">
            Tributos pagos hoje <span>(opcional)</span>
          </h3>
          <div className="calc-grupo">
            {campos.icms && (
              <CampoPercentual
                id="calc-icms"
                rotulo="ICMS efetivo"
                valor={entrada.icms}
                onChange={(valor) => onEntrada("icms", valor)}
                permiteVazio
                placeholder={setor ? numero(setor.icms * 100) : undefined}
                dica={`Deixe em branco para usar o padrão do setor${setor ? ` (${percent(setor.icms, 0)})` : ""}.`}
              />
            )}
            {campos.iss && (
              <CampoPercentual
                id="calc-iss"
                rotulo="ISS efetivo"
                valor={entrada.iss}
                onChange={(valor) => onEntrada("iss", valor)}
                permiteVazio
                maximo={0.05}
                placeholder={setor && setor.iss > 0 ? numero(setor.iss * 100) : undefined}
                dica={
                  setor && setor.iss > 0
                    ? `Deixe em branco para usar o padrão do setor (${percent(setor.iss, 0)}). O ISS vai de 2% a 5%.`
                    : "Deixe em branco para usar o padrão. O ISS vai de 2% a 5%."
                }
              />
            )}
            {campos.ipi && (
              <CampoPercentual
                id="calc-ipi"
                rotulo="IPI médio sobre o faturamento"
                valor={entrada.ipi}
                onChange={(valor) => onEntrada("ipi", valor ?? 0)}
                dica="Só para indústria ou importador. Deixe 0 se não paga IPI."
              />
            )}
          </div>
        </div>
      )}

      <div className="scenario-grid">
        <CampoSelecao
          id="calc-ano"
          rotulo="Comparar hoje com o ano"
          valor={ano}
          onChange={onAno}
          opcoes={ANOS_COMPARACAO.map((valor) => ({ valor, rotulo: String(valor) }))}
        />
        <CampoSelecao
          id="calc-cenario"
          rotulo="Cenário das alíquotas de referência"
          valor={cenario}
          onChange={onCenario}
          opcoes={data.scenarios.map((s, indice) => ({ valor: indice, rotulo: nomeCenario(s) }))}
        />
      </div>
      {cenario === indicePersonalizado && (
        <div className="calc-grupo calc-personalizado">
          <CampoPercentual
            id="calc-cbs2728"
            rotulo="CBS em 2027 e 2028"
            valor={personalizado.cbs2728}
            onChange={(valor) => onPersonalizado({ ...personalizado, cbs2728: valor ?? 0 })}
            maximo={0.5}
          />
          <CampoPercentual
            id="calc-cbs2933"
            rotulo="CBS de 2029 a 2033"
            valor={personalizado.cbs2933}
            onChange={(valor) => onPersonalizado({ ...personalizado, cbs2933: valor ?? 0 })}
            maximo={0.5}
          />
          <CampoPercentual
            id="calc-ibsref"
            rotulo="IBS de referência (2033)"
            valor={personalizado.ibsRef}
            onChange={(valor) => onPersonalizado({ ...personalizado, ibsRef: valor ?? 0 })}
            maximo={0.5}
          />
        </div>
      )}
      <div className="scenario-note">
        <Info size={16} aria-hidden="true" />
        <p>{notaCenario}</p>
      </div>
    </section>
  );
}
