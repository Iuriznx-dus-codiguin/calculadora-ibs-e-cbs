import { brl, percent } from "@/lib/reforma/format";
import { colunasComValor, rotuloAno, type LinhaAnual } from "./series";

interface Props {
  id: string;
  linhas: LinhaAnual[];
  anoSelecionado: LinhaAnual["ano"];
}

/** Tabela ano a ano com os valores do motor. Colunas sempre zeradas ficam de fora. */
export function TabelaAnual({ id, linhas, anoSelecionado }: Props) {
  const colunas = colunasComValor(linhas);
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-labelledby={`${id}-titulo`}>
      <table id={id}>
        <caption id={`${id}-titulo`} className="sr-only">
          Imposto mensal por tributo, de hoje a 2033
        </caption>
        <thead>
          <tr>
            <th scope="col">Ano</th>
            {colunas.map((c) => (
              <th key={c.chave} scope="col">
                {c.rotulo}
              </th>
            ))}
            <th scope="col">Total mensal</th>
            <th scope="col">Carga efetiva</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((linha) => {
            const selecionado = linha.ano === anoSelecionado;
            return (
              <tr key={linha.ano} className={selecionado ? "selected-year" : undefined}>
                <th scope="row">
                  {rotuloAno(linha.ano)}
                  {selecionado && <span className="selected-label">ano escolhido</span>}
                </th>
                {colunas.map((c) => (
                  <td key={c.chave}>{brl(linha[c.chave])}</td>
                ))}
                <td className="table-total">{brl(linha.total)}</td>
                <td>{percent(linha.pct)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
