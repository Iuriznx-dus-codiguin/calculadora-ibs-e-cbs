/**
 * Gráfico de barras empilhadas por ano com a linha de carga efetiva. Só desenha valores que já
 * vêm do motor; não calcula imposto.
 *
 * Um único eixo vertical em reais. A linha marca o total de cada ano; como carga = total ÷
 * faturamento, o eixo da direita apenas reescreve os mesmos traços em % do faturamento (mesma
 * escala, outra unidade), sem um segundo eixo independente.
 */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { brl, numeroCompacto, percent } from "@/lib/reforma/format";

export interface SerieGrafico {
  chave: string;
  rotulo: string;
  /** Cor de preenchimento (variável CSS), fixa por série. */
  cor: string;
}

export interface ColunaGrafico {
  chave: string;
  rotulo: string;
  /** Rótulo usado quando a coluna é estreita (ex.: "27" para 2027). */
  rotuloCurto: string;
  valores: Record<string, number>;
  total: number;
  /** Carga efetiva: total ÷ faturamento (decimal). */
  carga: number;
}

interface Props {
  titulo: string;
  series: SerieGrafico[];
  colunas: ColunaGrafico[];
  /** Faturamento mensal: converte os traços do eixo em % do faturamento. */
  receita: number;
  rotuloLinha: string;
  selecionada?: string;
  onSelecionar?: (chave: string) => void;
  /** Id da tabela com os mesmos valores (alternativa ao gráfico). */
  tabelaId?: string;
}

const ALTURA = 280;
const MARGEM = { topo: 26, base: 30, esquerda: 50 };
const LARGURA_MAX_BARRA = 24;
const VAO = 2;
const RAIO = 4;
const QUASE_ZERO = 0.005;

/** Passo "redondo" (1, 2, 2,5 ou 5 × 10ⁿ) para ~`alvo` divisões. */
function passoRedondo(amplitude: number, alvo: number) {
  const bruto = amplitude / alvo;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const fator = bruto / potencia;
  const redondo = fator <= 1 ? 1 : fator <= 2 ? 2 : fator <= 2.5 ? 2.5 : fator <= 5 ? 5 : 10;
  return redondo * potencia;
}

/** Retângulo com cantos arredondados só no lado de fora da pilha. */
function caminhoBarra(x: number, y: number, w: number, h: number, canto: "topo" | "base" | null) {
  if (h <= 0 || w <= 0) return "";
  const r = canto ? Math.min(RAIO, w / 2, h) : 0;
  if (canto === "topo")
    return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
  if (canto === "base")
    return `M${x},${y}H${x + w}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x + r}Q${x},${y + h} ${x},${y + h - r}Z`;
  return `M${x},${y}H${x + w}V${y + h}H${x}Z`;
}

export function GraficoAnual({
  titulo,
  series,
  colunas,
  receita,
  rotuloLinha,
  selecionada,
  onSelecionar,
  tabelaId,
}: Props) {
  const caixaRef = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(640);
  const [ativa, setAtiva] = useState<string | null>(null);
  const tituloId = useId();

  useEffect(() => {
    const caixa = caixaRef.current;
    if (!caixa || typeof ResizeObserver === "undefined") return;
    const medir = () => setLargura(Math.max(260, Math.round(caixa.clientWidth)));
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(caixa);
    return () => observador.disconnect();
  }, []);

  /** Séries com algum valor: as demais saem da legenda, mas cada série mantém a sua cor. */
  const seriesVisiveis = useMemo(
    () => series.filter((s) => colunas.some((c) => Math.abs(c.valores[s.chave] ?? 0) > QUASE_ZERO)),
    [series, colunas],
  );

  const temEixoPercentual = receita > 0;
  const margemDireita = temEixoPercentual ? 46 : 14;
  const larguraPlot = largura - MARGEM.esquerda - margemDireita;
  const alturaPlot = ALTURA - MARGEM.topo - MARGEM.base;

  const escala = useMemo(() => {
    let maximo = 0;
    let minimo = 0;
    for (const c of colunas) {
      let positivo = 0;
      let negativo = 0;
      for (const s of seriesVisiveis) {
        const v = c.valores[s.chave] ?? 0;
        if (v > 0) positivo += v;
        else negativo += v;
      }
      maximo = Math.max(maximo, positivo, c.total);
      minimo = Math.min(minimo, negativo, c.total);
    }
    if (maximo - minimo < QUASE_ZERO) maximo = 1;
    const passo = passoRedondo(maximo - minimo, 4);
    const topo = Math.ceil(maximo / passo) * passo;
    const base = Math.floor(minimo / passo) * passo;
    const tracos: number[] = [];
    for (let t = base; t <= topo + passo / 2; t += passo) tracos.push(Math.round(t * 100) / 100);
    const y = (valor: number) =>
      MARGEM.topo + alturaPlot - ((valor - base) / (topo - base)) * alturaPlot;
    return { y, tracos, passo };
  }, [colunas, seriesVisiveis, alturaPlot]);

  const faixa = colunas.length ? larguraPlot / colunas.length : larguraPlot;
  const larguraBarra = Math.max(6, Math.min(LARGURA_MAX_BARRA, faixa * 0.56));
  const rotulosCurtos = faixa < 42;
  const centro = (i: number) => MARGEM.esquerda + faixa * i + faixa / 2;
  const zero = escala.y(0);

  // Casas decimais do eixo em %: inteiro quando os traços ficam distintos sem decimais.
  const casasPercentuais = useMemo(() => {
    if (!temEixoPercentual) return 0;
    const inteiros = escala.tracos.map((t) => Math.round((t / receita) * 100));
    return new Set(inteiros).size === escala.tracos.length ? 0 : 1;
  }, [escala.tracos, receita, temEixoPercentual]);

  const pontos = colunas.map((c, i) => ({ x: centro(i), y: escala.y(c.total), coluna: c }));
  const caminhoLinha = pontos.map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join("");
  const indicesRotulados = new Set(
    [0, colunas.length - 1, colunas.findIndex((c) => c.chave === selecionada)].filter(
      (i) => i >= 0,
    ),
  );

  const descreverColuna = (c: ColunaGrafico) => {
    const partes = seriesVisiveis
      .filter((s) => Math.abs(c.valores[s.chave] ?? 0) > QUASE_ZERO)
      .map((s) => `${s.rotulo}: ${brl(c.valores[s.chave] ?? 0)}`);
    return `${c.rotulo}: total ${brl(c.total)}, carga de ${percent(c.carga)} do faturamento. ${partes.join("; ")}.`;
  };

  const teclado = (e: KeyboardEvent<SVGGElement>, chave: string) => {
    if (!onSelecionar) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelecionar(chave);
    }
  };

  const colunaAtiva = colunas.findIndex((c) => c.chave === ativa);
  const dica = colunaAtiva >= 0 ? colunas[colunaAtiva] : null;
  const dicaEsquerda = colunaAtiva >= 0 ? centro(colunaAtiva) : 0;

  return (
    <figure className="grafico" aria-labelledby={tituloId}>
      <figcaption id={tituloId} className="grafico-titulo">
        {titulo}
      </figcaption>
      <ul className="grafico-legenda">
        {[...seriesVisiveis].reverse().map((s) => (
          <li key={s.chave}>
            <span className="grafico-chave" style={{ background: s.cor }} aria-hidden="true" />
            {s.rotulo}
          </li>
        ))}
        <li>
          <svg width="22" height="12" aria-hidden="true" className="grafico-chave-linha">
            <line x1="1" y1="6" x2="21" y2="6" />
            <circle cx="11" cy="6" r="4" />
          </svg>
          {rotuloLinha}
        </li>
      </ul>
      <div className="grafico-unidades" aria-hidden="true">
        <span>R$ por mês</span>
        {temEixoPercentual && <span>% do faturamento</span>}
      </div>
      <div className="grafico-caixa" ref={caixaRef}>
        <svg
          width={largura}
          height={ALTURA}
          viewBox={`0 0 ${largura} ${ALTURA}`}
          role="group"
          aria-labelledby={tituloId}
        >
          {/* grade e eixos */}
          <g className="grafico-grade" aria-hidden="true">
            {escala.tracos.map((t) => (
              <g key={t}>
                <line
                  x1={MARGEM.esquerda}
                  x2={largura - margemDireita}
                  y1={escala.y(t)}
                  y2={escala.y(t)}
                  className={Math.abs(t) < QUASE_ZERO ? "is-zero" : undefined}
                />
                <text x={MARGEM.esquerda - 8} y={escala.y(t)} textAnchor="end" dy="0.32em">
                  {numeroCompacto(t)}
                </text>
                {temEixoPercentual && (
                  <text x={largura - margemDireita + 8} y={escala.y(t)} dy="0.32em">
                    {percent(t / receita, casasPercentuais)}
                  </text>
                )}
              </g>
            ))}
          </g>

          {/* ano escolhido */}
          {colunas.map((c, i) =>
            c.chave === selecionada ? (
              <rect
                key={`faixa-${c.chave}`}
                className="grafico-selecao"
                x={MARGEM.esquerda + faixa * i + 1}
                y={MARGEM.topo - 6}
                width={faixa - 2}
                height={alturaPlot + 6}
                rx={4}
                aria-hidden="true"
              />
            ) : null,
          )}

          {/* barras empilhadas */}
          <g aria-hidden="true">
            {colunas.map((c, i) => {
              const x = centro(i) - larguraBarra / 2;
              const positivos = seriesVisiveis.filter(
                (s) => (c.valores[s.chave] ?? 0) > QUASE_ZERO,
              );
              const negativos = seriesVisiveis.filter(
                (s) => (c.valores[s.chave] ?? 0) < -QUASE_ZERO,
              );
              let acumulado = 0;
              const blocos = positivos.map((s, k) => {
                const inicio = acumulado;
                acumulado += c.valores[s.chave] ?? 0;
                const yTopo = escala.y(acumulado);
                const yBase = escala.y(inicio) - (k > 0 ? VAO : 0);
                return (
                  <path
                    key={s.chave}
                    d={caminhoBarra(
                      x,
                      yTopo,
                      larguraBarra,
                      yBase - yTopo,
                      k === positivos.length - 1 ? "topo" : null,
                    )}
                    style={{ fill: s.cor }}
                  />
                );
              });
              acumulado = 0;
              const blocosNegativos = negativos.map((s, k) => {
                const inicio = acumulado;
                acumulado += c.valores[s.chave] ?? 0;
                const yTopo = escala.y(inicio) + (k > 0 || positivos.length ? VAO : 0);
                const yBase = escala.y(acumulado);
                return (
                  <path
                    key={s.chave}
                    d={caminhoBarra(
                      x,
                      yTopo,
                      larguraBarra,
                      yBase - yTopo,
                      k === negativos.length - 1 ? "base" : null,
                    )}
                    style={{ fill: s.cor }}
                  />
                );
              });
              return (
                <g key={c.chave}>
                  {blocos}
                  {blocosNegativos}
                </g>
              );
            })}
          </g>

          {/* linha de carga efetiva */}
          <g className="grafico-linha" aria-hidden="true">
            <path d={caminhoLinha} />
            {pontos.map((p) => (
              <circle key={p.coluna.chave} cx={p.x} cy={p.y} r={4} />
            ))}
            {pontos.map((p, i) =>
              indicesRotulados.has(i) ? (
                <text
                  key={`r-${p.coluna.chave}`}
                  x={p.x}
                  y={Math.max(12, p.y - 11)}
                  textAnchor={i === 0 ? "start" : i === pontos.length - 1 ? "end" : "middle"}
                  dx={i === 0 ? -4 : i === pontos.length - 1 ? 4 : 0}
                >
                  {percent(p.coluna.carga)}
                </text>
              ) : null,
            )}
          </g>

          {/* rótulos dos anos */}
          <g className="grafico-anos" aria-hidden="true">
            {colunas.map((c, i) => (
              <text
                key={c.chave}
                x={centro(i)}
                y={ALTURA - 10}
                textAnchor="middle"
                className={c.chave === selecionada ? "is-selecionado" : undefined}
              >
                {rotulosCurtos ? c.rotuloCurto : c.rotulo}
              </text>
            ))}
          </g>

          {/* alvos de foco e toque, maiores que as barras */}
          {colunas.map((c, i) => (
            <g
              key={`alvo-${c.chave}`}
              className="grafico-alvo"
              tabIndex={0}
              role={onSelecionar ? "button" : "img"}
              aria-label={descreverColuna(c)}
              aria-pressed={onSelecionar ? c.chave === selecionada : undefined}
              onMouseEnter={() => setAtiva(c.chave)}
              onMouseLeave={() => setAtiva((atual) => (atual === c.chave ? null : atual))}
              onFocus={() => setAtiva(c.chave)}
              onBlur={() => setAtiva((atual) => (atual === c.chave ? null : atual))}
              onClick={() => onSelecionar?.(c.chave)}
              onKeyDown={(e) => teclado(e, c.chave)}
            >
              <rect
                x={MARGEM.esquerda + faixa * i}
                y={MARGEM.topo - 6}
                width={faixa}
                height={alturaPlot + MARGEM.base + 6}
                rx={4}
              />
            </g>
          ))}
          {zero >= MARGEM.topo && zero <= MARGEM.topo + alturaPlot && (
            <line
              className="grafico-base"
              x1={MARGEM.esquerda}
              x2={largura - margemDireita}
              y1={zero}
              y2={zero}
              aria-hidden="true"
            />
          )}
        </svg>
        {dica && (
          <div
            className="grafico-dica"
            aria-hidden="true"
            style={{
              left: Math.min(Math.max(dicaEsquerda, 96), largura - 96),
              top: MARGEM.topo,
            }}
          >
            <strong>{dica.rotulo}</strong>
            <dl>
              {[...seriesVisiveis].reverse().map((s) => (
                <div key={s.chave}>
                  <dt>
                    <span className="grafico-chave" style={{ background: s.cor }} />
                    {s.rotulo}
                  </dt>
                  <dd>{brl(dica.valores[s.chave] ?? 0)}</dd>
                </div>
              ))}
              <div className="grafico-dica-total">
                <dt>Total</dt>
                <dd>{brl(dica.total)}</dd>
              </div>
              <div>
                <dt>{rotuloLinha}</dt>
                <dd>{percent(dica.carga)}</dd>
              </div>
            </dl>
          </div>
        )}
      </div>
      {(onSelecionar || tabelaId) && (
        <p className="grafico-nota">
          {onSelecionar && "Toque ou clique em um ano para escolhê-lo. "}
          {tabelaId && <a href={`#${tabelaId}`}>Ver os mesmos valores em tabela</a>}
        </p>
      )}
    </figure>
  );
}
