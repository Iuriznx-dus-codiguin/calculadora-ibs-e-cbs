import { useDeferredValue, useId, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AlertTriangle, ArrowRight, Search, SearchX, Tags, UserCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccess } from "@/components/reforma/acesso/access-provider";
import { RodapeResultado } from "@/components/reforma/comum/rodape-resultado";
import { canUseCore } from "@/config/products";
import { useEngine } from "@/hooks/use-engine";
import type { Group, Treatment } from "@/lib/reforma/engine";
import { percent } from "@/lib/reforma/format";
import { comTratamentoNoMixA } from "@/lib/reforma/modulos/classificacao";
import { storageErrorMessage } from "@/lib/reforma/storage";
import { calculadoraStore } from "@/lib/reforma/stores";

const TODOS = "__todos__";

/** "Redução de 60%, mantém crédito" a partir dos dados do tratamento. */
function resumoTratamento(t: Treatment | undefined): string {
  if (!t) return "Tratamento indisponível nesta versão";
  if (t.reduction === 0) return "Alíquota cheia, com crédito para o cliente";
  const reducao =
    t.reduction === 1 ? "Sem IBS e CBS" : `Alíquota ${percent(1 - t.reduction, 0)} da padrão`;
  return `${reducao}, ${t.keepCredit ? "mantém o crédito das compras" : "sem crédito das compras"}`;
}

export function Classificacao() {
  const { engine, data, versao } = useEngine();
  const { products } = useAccess();
  const navigate = useNavigate();
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState(TODOS);
  const [erro, setErro] = useState<string | null>(null);
  const buscaAdiada = useDeferredValue(busca);
  const idBusca = useId();
  const calculadoraLiberada = canUseCore(products);

  const tratamentosUsados = useMemo(
    () => data.treatments.filter((t) => data.groups.some((g) => g.treatment === t.name)),
    [data],
  );

  const termo = buscaAdiada.trim();
  const encontrados: Group[] = useMemo(
    () => (termo ? engine.classify(termo) : data.groups),
    [engine, data, termo],
  );
  const grupos = filtro === TODOS ? encontrados : encontrados.filter((g) => g.treatment === filtro);
  const buscaCurta = termo !== "" && termo.replace(/[^\p{L}\p{N}]/gu, "").length < 3;

  const usarNaCalculadora = (tratamento: string) => {
    // Dados ausentes ou danificados: a Calculadora também começaria do padrão.
    const lido = calculadoraStore.read();
    const atual = (lido.ok ? lido.value : null) ?? calculadoraStore.fallback();
    const { estado, efeito } = comTratamentoNoMixA(atual, tratamento);
    if (efeito === "cheio") {
      setErro(
        "O mix de tratamentos da Calculadora já está cheio. Remova uma linha antes de incluir outra.",
      );
      return;
    }
    if (efeito !== "ja-existe") {
      const gravado = calculadoraStore.write(estado);
      if (!gravado.ok) {
        setErro(
          `${storageErrorMessage(gravado.error.kind)} Escolha o tratamento direto nos Ajustes avançados da Calculadora.`,
        );
        return;
      }
    }
    void navigate({ to: "/calculadora", search: { ajustes: 1 } });
  };

  const tratamentoDe = (nome: string) => data.treatments.find((t) => t.name === nome);

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">MÓDULO · PRODUTOS E SERVIÇOS</div>
          <h1>Classificação</h1>
          <p>
            Encontre o tratamento do seu produto ou serviço nos {data.groups.length} grupos da LC
            214/2025, com a base legal e o que guardar de prova.
          </p>
        </div>
      </div>

      <section className="calculator-input" aria-labelledby="class-busca-titulo">
        <div className="section-heading">
          <span className="section-icon" aria-hidden="true">
            <Search size={18} />
          </span>
          <h2 id="class-busca-titulo">Buscar</h2>
          <span className="section-caption">Busque por palavras do dia a dia</span>
        </div>
        <div className="field class-busca">
          <label htmlFor={idBusca}>Produto, serviço ou atividade</label>
          <div className="class-busca-campo">
            <Search size={17} aria-hidden="true" />
            <Input
              id={idBusca}
              type="search"
              autoComplete="off"
              enterKeyHint="search"
              placeholder="Ex.: arroz, advogado, escola"
              value={busca}
              maxLength={120}
              onChange={(e) => setBusca(e.target.value)}
              aria-describedby={`${idBusca}-dica`}
            />
            {busca && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Limpar a busca"
                onClick={() => setBusca("")}
              >
                <X size={16} aria-hidden="true" />
              </Button>
            )}
          </div>
          <p id={`${idBusca}-dica`} className="field-hint">
            A busca também entende sinônimos, como “dentista”, “remédio” e “software”.
          </p>
        </div>
        <fieldset className="field class-filtros">
          <legend className="calc-legenda">Filtrar por tratamento</legend>
          <div className="regime-chips">
            <Button
              type="button"
              variant="regime"
              aria-pressed={filtro === TODOS}
              onClick={() => setFiltro(TODOS)}
            >
              Todos
            </Button>
            {tratamentosUsados.map((t) => (
              <Button
                key={t.name}
                type="button"
                variant="regime"
                aria-pressed={filtro === t.name}
                onClick={() => setFiltro(t.name)}
              >
                {t.name}
              </Button>
            ))}
          </div>
        </fieldset>
      </section>

      {erro && (
        <p className="storage-warning" role="alert">
          {erro}
        </p>
      )}

      <section className="results-section" aria-labelledby="class-resultado-titulo">
        <div className="results-heading">
          <h2 id="class-resultado-titulo">
            {termo ? `Resultado para “${termo}”` : "Todos os grupos"}
          </h2>
          <span role="status">
            {grupos.length} {grupos.length === 1 ? "grupo" : "grupos"}
          </span>
        </div>

        {grupos.length === 0 ? (
          <div className="modulo-vazio" role="status">
            <SearchX size={28} aria-hidden="true" />
            <h2>Nenhum grupo encontrado</h2>
            <p>
              {buscaCurta
                ? "Digite ao menos 3 letras."
                : "Tente outra palavra ou tire o filtro. O que não se encaixa em nenhum grupo segue a alíquota padrão."}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setBusca("");
                setFiltro(TODOS);
              }}
            >
              Ver todos os grupos
            </Button>
          </div>
        ) : (
          <ul className="class-lista">
            {grupos.map((g) => {
              const t = tratamentoDe(g.treatment);
              return (
                <li key={g.name}>
                  <article className="class-card" aria-labelledby={`grupo-${slug(g.name)}`}>
                    <header>
                      <h3 id={`grupo-${slug(g.name)}`}>{g.name}</h3>
                      <span className="class-tratamento">
                        <Tags size={14} aria-hidden="true" /> {g.treatment}
                      </span>
                    </header>
                    <p className="class-resumo">{resumoTratamento(t)}</p>
                    <dl className="class-fatos">
                      {(
                        [
                          ["Exemplos", g.examples],
                          ["Base legal", g.legal],
                          ["O que provar", g.proof],
                        ] as const
                      )
                        .filter(([, valor]) => valor.trim() !== "")
                        .map(([rotulo, valor]) => (
                          <div key={rotulo}>
                            <dt>{rotulo}</dt>
                            <dd>{valor}</dd>
                          </div>
                        ))}
                    </dl>
                    {g.alert && (
                      <p className="aviso-campo">
                        <AlertTriangle size={16} aria-hidden="true" />
                        <span>{g.alert}</span>
                      </p>
                    )}
                    <footer>
                      {g.review && (
                        <span className="class-revisar">
                          <UserCheck size={14} aria-hidden="true" /> Revise com seu contador
                        </span>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!calculadoraLiberada || !t}
                        title={
                          calculadoraLiberada
                            ? undefined
                            : "A Calculadora não está nos seus códigos"
                        }
                        onClick={() => usarNaCalculadora(g.treatment)}
                      >
                        Usar este tratamento na Calculadora <ArrowRight aria-hidden="true" />
                        <span className="sr-only"> ({g.name})</span>
                      </Button>
                    </footer>
                  </article>
                </li>
              );
            })}
          </ul>
        )}
        <p className="table-note">
          “Usar na Calculadora” liga o Módulo A (mix de tratamentos) com este tratamento. Se o
          Módulo A já estiver ligado, o tratamento entra com 0% para você dividir o faturamento.
        </p>
      </section>

      <RodapeResultado dataReferencia={versao.data} />
    </>
  );
}

const slug = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
