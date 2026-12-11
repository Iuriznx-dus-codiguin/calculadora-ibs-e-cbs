import { useId } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Simulacao } from "@/lib/reforma/historico";
import { linhasLadoALado, type ItemRelatorio, type Relatorio } from "./relatorio";

interface Lado {
  simulacao: Simulacao;
  relatorio: Relatorio;
}

function TabelaLadoALado({
  titulo,
  a,
  b,
  nomeA,
  nomeB,
}: {
  titulo: string;
  a: ItemRelatorio[];
  b: ItemRelatorio[];
  nomeA: string;
  nomeB: string;
}) {
  const id = useId();
  const linhas = linhasLadoALado(a, b);
  if (!linhas.length) return null;
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-labelledby={`${id}-titulo`}>
      <table className="historico-tabela-comparacao">
        <caption id={`${id}-titulo`} className="historico-legenda-tabela">
          {titulo}
        </caption>
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col">{nomeA}</th>
            <th scope="col">{nomeB}</th>
            <th scope="col">Diferença (2ª − 1ª)</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.chave} className={l.a !== l.b ? "is-diferente" : undefined}>
              <th scope="row">{l.rotulo}</th>
              <td>{l.a}</td>
              <td>{l.b}</td>
              <td>{l.diferenca ?? (l.a === l.b ? "igual" : "—")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Duas simulações do mesmo tipo lado a lado, com a diferença de cada item. */
export function ComparacaoLadoALado({
  a,
  b,
  onFechar,
}: {
  a: Lado;
  b: Lado;
  onFechar: () => void;
}) {
  return (
    <section className="historico-comparacao" aria-labelledby="historico-comparacao-titulo">
      <div className="results-heading">
        <h2 id="historico-comparacao-titulo">Comparação lado a lado</h2>
        <Button type="button" variant="ghost" size="sm" onClick={onFechar}>
          <X aria-hidden="true" /> Fechar comparação
        </Button>
      </div>
      <p className="table-note">
        1ª: <strong>{a.simulacao.nome}</strong> · 2ª: <strong>{b.simulacao.nome}</strong>. Cada uma
        é recalculada com a própria versão de parâmetros e o próprio cenário.
      </p>
      <TabelaLadoALado
        titulo="Indicadores"
        a={a.relatorio.indicadores}
        b={b.relatorio.indicadores}
        nomeA={a.simulacao.nome}
        nomeB={b.simulacao.nome}
      />
      <TabelaLadoALado
        titulo="Dados informados"
        a={[
          { chave: "_cenario", rotulo: "Cenário", valor: a.relatorio.cenario, formato: "texto" },
          ...a.relatorio.entradas,
        ]}
        b={[
          { chave: "_cenario", rotulo: "Cenário", valor: b.relatorio.cenario, formato: "texto" },
          ...b.relatorio.entradas,
        ]}
        nomeA={a.simulacao.nome}
        nomeB={b.simulacao.nome}
      />
    </section>
  );
}
