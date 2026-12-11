import { brl } from "@/lib/reforma/format";

export interface BarraHorizontal {
  chave: string;
  rotulo: string;
  valor: number;
  detalhe: string;
  /** Selo de texto ao lado do rótulo (ex.: "Menor carga"). */
  selo?: string | undefined;
}

/**
 * Barras horizontais de uma só série (ex.: capital de giro por modelo, imposto por regime). Os
 * valores vêm do motor; o gráfico só desenha. Valores negativos saem para a esquerda do zero.
 */
export function BarrasHorizontais({
  titulo,
  barras,
  tabelaId,
}: {
  titulo: string;
  barras: BarraHorizontal[];
  tabelaId: string;
}) {
  const minimo = Math.min(0, ...barras.map((b) => b.valor));
  const maximo = Math.max(0, ...barras.map((b) => b.valor));
  const faixa = maximo - minimo || 1;
  const zero = (-minimo / faixa) * 100;

  return (
    <figure className="barras-h">
      <figcaption className="grafico-titulo">{titulo}</figcaption>
      <ul className="barras-h-lista">
        {barras.map((barra) => {
          const largura = (Math.abs(barra.valor) / faixa) * 100;
          const inicio = barra.valor < 0 ? zero - largura : zero;
          return (
            <li key={barra.chave} className="barras-h-item">
              <div className="barras-h-rotulo">
                <span>
                  {barra.rotulo}
                  {barra.selo && <em className="barras-h-selo">{barra.selo}</em>}
                </span>
                <strong>{brl(barra.valor)}</strong>
              </div>
              <div className="barras-h-trilho" aria-hidden="true">
                {minimo < 0 && <i className="barras-h-zero" style={{ left: `${zero}%` }} />}
                {largura > 0 && (
                  <b
                    className={barra.valor < 0 ? "is-negativa" : undefined}
                    style={{ left: `${inicio}%`, width: `max(${largura}%, 2px)` }}
                  />
                )}
              </div>
              <span className="barras-h-detalhe">{barra.detalhe}</span>
            </li>
          );
        })}
      </ul>
      <p className="grafico-nota">
        <a href={`#${tabelaId}`}>Ver os mesmos valores em tabela</a>
      </p>
    </figure>
  );
}
