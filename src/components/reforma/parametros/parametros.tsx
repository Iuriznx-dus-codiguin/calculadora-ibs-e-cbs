import { Link } from "@tanstack/react-router";
import { BookMarked, ExternalLink, Landmark, RotateCcw, SlidersHorizontal } from "lucide-react";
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
import { CampoDinheiro, CampoPercentual } from "@/components/reforma/comum/campos";
import { useEngine } from "@/hooks/use-engine";
import {
  PARAMETROS_FEDERAIS,
  indicePersonalizado,
  nomeCenario,
  type Ajustes,
  type CenarioPersonalizado,
  type ParamKey,
} from "@/lib/reforma/ajustes";
import { brl, percent } from "@/lib/reforma/format";
import { storageErrorMessage } from "@/lib/reforma/storage";
import { rotuloVersao } from "@/lib/reforma/versao";
import { useAjustes } from "./ajustes-provider";

/** Leis e decisões de onde vêm os parâmetros. Links para o texto oficial no Planalto. */
const FONTES_LEGAIS = [
  {
    nome: "Emenda Constitucional nº 132/2023",
    descricao: "Cria o IBS, a CBS e o Imposto Seletivo e fixa a transição de 2026 a 2033.",
    url: "https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm",
  },
  {
    nome: "Lei Complementar nº 214/2025",
    descricao: "Regulamenta o IBS e a CBS: alíquotas, reduções, créditos e regimes específicos.",
    url: "https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm",
  },
  {
    nome: "Lei Complementar nº 123/2006",
    descricao: "Simples Nacional e MEI: anexos, faixas, sublimite e Fator R.",
    url: "https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm",
  },
] as const;

const igual = (a: number, b: number) => Math.abs(a - b) < 1e-9;

export function Parametros() {
  const { ajustes, setAjustes, restaurarPadrao, error } = useAjustes();
  const { data, versao, cenario } = useEngine();
  const iPersonalizado = indicePersonalizado(data);
  const padraoPersonalizado = data.scenarios[iPersonalizado];
  const personalizado: CenarioPersonalizado = ajustes.personalizado ?? {
    cbs2728: padraoPersonalizado.cbs2728,
    cbs2933: padraoPersonalizado.cbs2933,
    ibsRef: padraoPersonalizado.ibsRef,
  };
  const alterados = Object.keys(ajustes.federais).length;
  const temAjustes = ajustes.cenario !== 0 || ajustes.personalizado !== null || alterados > 0;

  const setFederal = (chave: ParamKey, valor: number) =>
    setAjustes((anterior: Ajustes) => {
      const federais = { ...anterior.federais };
      if (igual(valor, data.params[chave])) delete federais[chave];
      else federais[chave] = valor;
      return { ...anterior, federais };
    });

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">CENÁRIO E PREMISSAS</div>
          <h1>Parâmetros</h1>
          <p>
            Escolha o cenário das alíquotas e, se quiser, ajuste as premissas federais. Os ajustes
            ficam só neste navegador e valem para a Calculadora e os módulos.
          </p>
        </div>
        <Link to="/atualizacoes" className="version-chip">
          Parâmetros {rotuloVersao(versao)}
        </Link>
      </div>

      {error && (
        <p className="storage-warning" role="status">
          {storageErrorMessage(error.kind)} Os ajustes valem apenas nesta visita.
        </p>
      )}

      <section className="param-secao" aria-labelledby="param-cenario-titulo">
        <div className="section-heading">
          <span className="section-icon" aria-hidden="true">
            <Landmark size={18} />
          </span>
          <h2 id="param-cenario-titulo">Cenário das alíquotas de referência</h2>
        </div>
        <fieldset className="param-cenarios">
          <legend className="sr-only">Cenário das alíquotas de referência</legend>
          {data.scenarios.map((s, indice) => {
            const valores = indice === iPersonalizado ? personalizado : s;
            const escolhido = cenario === indice;
            return (
              <label key={s.name} className={`param-cenario ${escolhido ? "is-escolhido" : ""}`}>
                <input
                  type="radio"
                  name="cenario"
                  value={indice}
                  checked={escolhido}
                  onChange={() => setAjustes((anterior) => ({ ...anterior, cenario: indice }))}
                />
                <span className="param-cenario-corpo">
                  <span className="param-cenario-nome">
                    {nomeCenario(s)}
                    {indice === 0 && <span className="param-selo">Padrão</span>}
                  </span>
                  <span className="param-cenario-taxas">
                    <span>
                      CBS 2027–2028 <b>{percent(valores.cbs2728, 1)}</b>
                    </span>
                    <span>
                      CBS 2029–2033 <b>{percent(valores.cbs2933, 1)}</b>
                    </span>
                    <span>
                      IBS em 2033 <b>{percent(valores.ibsRef, 1)}</b>
                    </span>
                  </span>
                  <span className="param-cenario-nota">{s.note}</span>
                </span>
              </label>
            );
          })}
        </fieldset>
        {cenario === iPersonalizado && (
          <div className="calc-grupo param-personalizado">
            <CampoPercentual
              id="param-cbs2728"
              rotulo="CBS em 2027 e 2028"
              valor={personalizado.cbs2728}
              onChange={(v) =>
                setAjustes((a) => ({ ...a, personalizado: { ...personalizado, cbs2728: v ?? 0 } }))
              }
              maximo={0.5}
            />
            <CampoPercentual
              id="param-cbs2933"
              rotulo="CBS de 2029 a 2033"
              valor={personalizado.cbs2933}
              onChange={(v) =>
                setAjustes((a) => ({ ...a, personalizado: { ...personalizado, cbs2933: v ?? 0 } }))
              }
              maximo={0.5}
            />
            <CampoPercentual
              id="param-ibsref"
              rotulo="IBS de referência (2033)"
              valor={personalizado.ibsRef}
              onChange={(v) =>
                setAjustes((a) => ({ ...a, personalizado: { ...personalizado, ibsRef: v ?? 0 } }))
              }
              maximo={0.5}
            />
          </div>
        )}
      </section>

      <section className="param-secao" aria-labelledby="param-federais-titulo">
        <div className="section-heading">
          <span className="section-icon" aria-hidden="true">
            <SlidersHorizontal size={18} />
          </span>
          <h2 id="param-federais-titulo">Premissas federais</h2>
          {alterados > 0 && (
            <span className="param-selo is-alterado">
              {alterados} {alterados === 1 ? "alterada" : "alteradas"}
            </span>
          )}
        </div>
        <p className="param-intro">
          Valores da versão {versao.versao} dos parâmetros. Altere só se o seu caso for diferente
          (ex.: crédito de serviços parcial). Cada campo mostra o padrão.
        </p>
        <div className="param-federais">
          {PARAMETROS_FEDERAIS.map(({ key, rotulo, tipo }) => {
            const padrao = data.params[key];
            const valor = ajustes.federais[key] ?? padrao;
            const alterado = ajustes.federais[key] !== undefined;
            const dica = (
              <>
                Padrão: {tipo === "taxa" ? percent(padrao, 2) : brl(padrao)}
                {alterado && (
                  <>
                    {" · "}
                    <span className="param-alterado">alterado</span>{" "}
                    <button
                      type="button"
                      className="param-voltar"
                      onClick={() => setFederal(key, padrao)}
                    >
                      voltar ao padrão
                    </button>
                  </>
                )}
              </>
            );
            return tipo === "taxa" ? (
              <CampoPercentual
                key={key}
                id={`param-${key}`}
                rotulo={rotulo}
                valor={valor}
                onChange={(v) => setFederal(key, v ?? 0)}
                dica={dica}
                className={alterado ? "is-alterado" : undefined}
              />
            ) : (
              <CampoDinheiro
                key={key}
                id={`param-${key}`}
                rotulo={rotulo}
                valor={valor}
                onChange={(v) => setFederal(key, v)}
                dica={dica}
                className={alterado ? "is-alterado" : undefined}
              />
            );
          })}
        </div>
      </section>

      <div className="param-restaurar">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button type="button" variant="outline" disabled={!temAjustes}>
              <RotateCcw size={16} aria-hidden="true" /> Restaurar padrão
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Restaurar os parâmetros padrão?</AlertDialogTitle>
              <AlertDialogDescription>
                O cenário volta para “{nomeCenario(data.scenarios[0])}”, as alíquotas do cenário
                personalizado e as premissas federais voltam aos valores da versão {versao.versao}.
                As simulações da Calculadora não são apagadas.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={restaurarPadrao}>Restaurar padrão</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        {!temAjustes && <span>Você está usando os parâmetros padrão.</span>}
      </div>

      <section className="param-secao" aria-labelledby="param-fontes-titulo">
        <div className="section-heading">
          <span className="section-icon" aria-hidden="true">
            <BookMarked size={18} />
          </span>
          <h2 id="param-fontes-titulo">Fontes</h2>
        </div>
        <ul className="param-fontes">
          {FONTES_LEGAIS.map((fonte) => (
            <li key={fonte.url}>
              <a href={fonte.url} target="_blank" rel="noopener noreferrer">
                {fonte.nome} <ExternalLink size={14} aria-hidden="true" />
                <span className="sr-only"> (abre em nova aba)</span>
              </a>
              <p>{fonte.descricao}</p>
            </li>
          ))}
        </ul>
        <h3 className="param-subtitulo">Cenários</h3>
        <ul className="param-lista">
          {data.scenarios.map((s) => (
            <li key={s.name}>
              <b>{nomeCenario(s)}:</b> {s.note}
            </li>
          ))}
        </ul>
        <h3 className="param-subtitulo">Tratamentos e base legal</h3>
        <ul className="param-lista">
          {data.treatments.map((t) => (
            <li key={t.name}>
              <b>{t.name}:</b> {t.legal}
              {t.keepCredit ? "" : " (quem vende não mantém o crédito das compras)"}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
