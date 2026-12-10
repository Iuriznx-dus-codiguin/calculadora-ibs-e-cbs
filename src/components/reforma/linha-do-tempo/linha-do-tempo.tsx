import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarRange, FlaskConical, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RodapeResultado } from "@/components/reforma/comum/rodape-resultado";
import { useEngine } from "@/hooks/use-engine";
import { nomeCenario } from "@/lib/reforma/ajustes";
import type { Ano } from "@/lib/reforma/engine";
import { percent } from "@/lib/reforma/format";
import { descreverFator, fator, marcosDoAno, type AnoDaReforma } from "./marcos";
import { rotuloVersao } from "@/lib/reforma/versao";

export function LinhaDoTempo() {
  const { engine, data, versao } = useEngine();
  const anoAtual = new Date().getFullYear();
  const anos = data.years.filter((a): a is AnoDaReforma => a !== "HOJE");

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">TRANSIÇÃO 2026–2033</div>
          <h1>
            Linha do <span>tempo</span>
          </h1>
          <p>O que muda em cada ano da reforma tributária do consumo.</p>
        </div>
        <Link to="/parametros" className="version-chip">
          Cenário: {nomeCenario(engine.scenario).split(" — ")[0]}
        </Link>
      </div>

      <ol className="linha-tempo">
        {anos.map((ano, indice) => {
          const y = engine.yearParams(ano);
          const anterior: Ano = indice === 0 ? "HOJE" : anos[indice - 1];
          const teste = fator(data.test, ano) > 0;
          const atual = ano === anoAtual;
          return (
            <li key={ano} className={`linha-tempo-ano ${atual ? "is-atual" : ""}`}>
              <div className="linha-tempo-marca" aria-hidden="true" />
              <article aria-labelledby={`lt-${ano}`}>
                <header>
                  <h2 id={`lt-${ano}`}>{ano}</h2>
                  {atual && (
                    <span className="linha-tempo-selo is-atual">
                      <MapPin size={14} aria-hidden="true" /> Ano atual
                    </span>
                  )}
                  {teste && (
                    <span className="linha-tempo-selo">
                      <FlaskConical size={14} aria-hidden="true" /> Teste
                    </span>
                  )}
                </header>
                <p className="linha-tempo-marcos">{marcosDoAno(data, ano, anterior).join(" · ")}</p>
                <dl className="linha-tempo-fatos">
                  <div>
                    <dt>CBS</dt>
                    <dd>{percent(y.cbs, 1)}</dd>
                  </div>
                  <div>
                    <dt>IBS</dt>
                    <dd>{percent(y.ibs, 1)}</dd>
                  </div>
                  <div>
                    <dt>PIS/Cofins</dt>
                    <dd>{descreverFator(y.pc)}</dd>
                  </div>
                  <div>
                    <dt>ICMS e ISS</dt>
                    <dd>{descreverFator(y.res)}</dd>
                  </div>
                  <div>
                    <dt>IPI</dt>
                    <dd>
                      {y.ipi <= 0
                        ? "Zerado, exceto itens específicos e Zona Franca"
                        : descreverFator(y.ipi)}
                    </dd>
                  </div>
                </dl>
                {teste && (
                  <p className="linha-tempo-nota">
                    A CBS e o IBS aparecem destacados na nota fiscal, mas não aumentam o imposto a
                    pagar neste ano.
                  </p>
                )}
                {ano === 2027 || ano === 2028 ? (
                  <p className="linha-tempo-nota">
                    A CBS cobrada é 0,1 ponto menor que a referência do cenário, por causa do
                    IBS-teste de 0,1%.
                  </p>
                ) : null}
              </article>
            </li>
          );
        })}
      </ol>

      <div className="linha-tempo-cta">
        <CalendarRange size={20} aria-hidden="true" />
        <p>
          Alíquotas do cenário “{nomeCenario(engine.scenario)}”, com os parâmetros{" "}
          {rotuloVersao(versao)}. Troque o cenário em Parâmetros.
        </p>
        <Button asChild>
          <Link to="/calculadora">
            Ver o efeito na sua empresa <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </Button>
      </div>

      <RodapeResultado dataReferencia={versao.data} />
    </>
  );
}
