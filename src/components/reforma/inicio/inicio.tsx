import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Calculator, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAccess } from "@/components/reforma/acesso/access-provider";
import { AccessForm } from "@/components/reforma/acesso/access-screen";
import { VersionBanner } from "@/components/reforma/atualizacoes/version-banner";
import { KitGrid } from "@/components/reforma/modulos/kit-grid";
import { canUseCore } from "@/config/products";
import { useEngine } from "@/hooks/use-engine";
import { useStoredState } from "@/hooks/use-stored-state";
import { brl, percent } from "@/lib/reforma/format";
import { paraCalcInput } from "@/lib/reforma/simulacao";
import { calculadoraStore } from "@/lib/reforma/stores";
import { rotuloVersao } from "@/lib/reforma/versao";

export function saudacao(hora: number): string {
  if (hora >= 5 && hora < 12) return "Bom dia";
  if (hora >= 12 && hora < 18) return "Boa tarde";
  return "Boa noite";
}

function UltimaSimulacao() {
  const { value: estado, salvo, ready } = useStoredState(calculadoraStore);
  const { engine, data } = useEngine();
  const resumo = useMemo(() => {
    const input = paraCalcInput(estado.entrada, data);
    const hoje = engine.calc(input, "HOJE");
    const ano = engine.calc(input, estado.ano);
    return { input, hoje, ano, delta: ano.total - hoje.total };
  }, [engine, data, estado]);

  if (!ready) return <div className="home-card home-skeleton" aria-busy="true" />;
  if (!salvo)
    return (
      <div className="home-card home-empty">
        <Calculator size={26} strokeWidth={1.5} aria-hidden="true" />
        <div>
          <h3>Você ainda não fez uma simulação</h3>
          <p>Informe regime, setor e valores mensais para ver a carga de hoje até 2033.</p>
        </div>
        <Button asChild>
          <Link to="/calculadora">
            Fazer a primeira simulação <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
    );

  const { input, hoje, ano, delta } = resumo;
  const rotuloAno = estado.ano === "HOJE" ? "hoje" : `em ${estado.ano}`;
  const sentido = delta > 0.005 ? "sobe" : delta < -0.005 ? "cai" : "igual";
  const Seta = sentido === "sobe" ? ArrowUpRight : sentido === "cai" ? ArrowDownRight : Minus;
  return (
    <div className="home-card home-last">
      <div className="home-last-main">
        <span className="eyebrow">ÚLTIMA SIMULAÇÃO</span>
        <h3>
          {input.regime} · {input.setor}
        </h3>
        <p>Faturamento mensal de {brl(input.R)}</p>
      </div>
      <dl className="home-last-figures">
        <div>
          <dt>Imposto hoje</dt>
          <dd>
            {brl(hoje.total)} <small>{percent(hoje.pct)}</small>
          </dd>
        </div>
        <div>
          <dt>Imposto {rotuloAno}</dt>
          <dd>
            {brl(ano.total)} <small>{percent(ano.pct)}</small>
          </dd>
        </div>
        <div className={`home-delta is-${sentido}`}>
          <dt>Diferença mensal</dt>
          <dd>
            <Seta size={16} aria-hidden="true" />
            {delta > 0 ? "+" : ""}
            {brl(delta)}
          </dd>
        </div>
      </dl>
      <Button asChild variant="outline">
        <Link to="/calculadora">
          Abrir na Calculadora <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );
}

export function Inicio() {
  const { products, versao } = useAccess();
  const hora = new Date().getHours();
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">ÁREA DO KIT</div>
          <h1>{saudacao(hora)}!</h1>
          <p>Sua calculadora da reforma tributária (IBS e CBS) está pronta.</p>
        </div>
        {versao && (
          <Link to="/atualizacoes" className="version-chip">
            Parâmetros {rotuloVersao(versao)}
          </Link>
        )}
      </div>
      <VersionBanner />
      {canUseCore(products) && (
        <section className="home-section" aria-label="Última simulação">
          <UltimaSimulacao />
        </section>
      )}
      <section className="home-section" aria-labelledby="kit-title">
        <div className="results-heading">
          <h2 id="kit-title">Seu kit</h2>
          <span>Itens com cadeado ainda não fazem parte do seu acesso</span>
        </div>
        <KitGrid />
      </section>
      <section className="activate-section" id="ativar-codigo" aria-label="Ativar outro código">
        <AccessForm additional />
      </section>
    </>
  );
}
