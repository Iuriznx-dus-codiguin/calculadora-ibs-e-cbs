import { useId, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Plus,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Switch } from "@/components/ui/switch";
import { CampoPercentual, CampoSelecao } from "@/components/reforma/comum/campos";
import type { RFData } from "@/lib/reforma/engine";
import { percent, pontosPercentuais } from "@/lib/reforma/format";
import {
  AVANCADO_PADRAO,
  PST_PADRAO,
  credFatorPonderado,
  somaFechada,
  somaPercentuais,
  type Avancado,
  type CamposDoRegime,
  type LinhaFornecedor,
  type LinhaMix,
} from "@/lib/reforma/simulacao";

interface Props {
  avancado: Avancado;
  onChange: (avancado: Avancado) => void;
  data: RFData;
  /** Tratamento do setor escolhido: primeira linha do Módulo A ao ativá-lo. */
  tratamentoDoSetor: string;
  campos: CamposDoRegime;
}

/** Situação da soma de percentuais (100%), com a diferença em pontos. */
function SomaPercentual({ valores, rotulo }: { valores: number[]; rotulo: string }) {
  const soma = somaPercentuais(valores);
  if (somaFechada(valores))
    return (
      <p className="calc-soma is-ok" role="status">
        <CheckCircle2 size={16} aria-hidden="true" /> {rotulo}: {percent(soma, 0)}.
      </p>
    );
  return (
    <p className="calc-soma is-erro" role="status">
      <AlertTriangle size={16} aria-hidden="true" />
      {rotulo}: {percent(soma, 1)} ({soma < 1 ? "faltam" : "passou"}{" "}
      {pontosPercentuais(Math.abs(soma - 1)).replace("+", "")}). Ajuste para 100%; até lá, este
      ajuste não entra no cálculo.
    </p>
  );
}

function Modulo({
  titulo,
  descricao,
  ativo,
  onAtivo,
  semEfeito,
  children,
}: {
  titulo: string;
  descricao: string;
  ativo: boolean;
  onAtivo: (ativo: boolean) => void;
  semEfeito: string | null;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className={`calc-modulo ${ativo ? "is-ativo" : ""}`}>
      <div className="calc-modulo-topo">
        <div>
          <label htmlFor={id} className="calc-modulo-titulo">
            {titulo}
          </label>
          <p id={`${id}-descricao`} className="calc-modulo-descricao">
            {descricao}
          </p>
        </div>
        <Switch
          id={id}
          checked={ativo}
          onCheckedChange={onAtivo}
          aria-describedby={`${id}-descricao`}
        />
      </div>
      {ativo && semEfeito && (
        <p className="aviso-campo is-info">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>{semEfeito}</span>
        </p>
      )}
      {ativo && children}
    </div>
  );
}

export function AjustesAvancados({ avancado, onChange, data, tratamentoDoSetor, campos }: Props) {
  const [aberto, setAberto] = useState(false);
  const ativos = [avancado.mixAtivo, avancado.fornecedoresAtivo, avancado.stAtivo].filter(
    Boolean,
  ).length;
  const atualizar = (parcial: Partial<Avancado>) => onChange({ ...avancado, ...parcial });

  const semCredito = campos.compras
    ? null
    : "Neste regime, IBS e CBS não são recolhidos por fora: o ajuste fica guardado, mas não muda o resultado.";
  const semSt = campos.st
    ? null
    : "O ICMS-ST só pesa para setores de ICMS no Lucro Presumido, no Lucro Real ou no Simples acima do sublimite.";

  // Módulo A
  const setMix = (mix: LinhaMix[]) => atualizar({ mix });
  const tratamentos = data.treatments.map((t) => ({ valor: t.name, rotulo: t.name }));
  const mixInvalido = avancado.mix.some(
    (l) => !data.treatments.some((t) => t.name === l.tratamento),
  );

  // Módulo B
  const setFornecedor = (indice: number, parcial: Partial<LinhaFornecedor>) =>
    atualizar({
      fornecedores: avancado.fornecedores.map((f, i) => (i === indice ? { ...f, ...parcial } : f)),
    });
  const credFator = credFatorPonderado(avancado.fornecedores);

  return (
    <Collapsible open={aberto} onOpenChange={setAberto} className="calc-avancado">
      <CollapsibleTrigger asChild>
        <button type="button" className="calc-avancado-gatilho">
          <SlidersHorizontal size={18} aria-hidden="true" />
          <span>Ajustes avançados</span>
          {ativos > 0 && (
            <span className="calc-avancado-contador">
              {ativos} {ativos === 1 ? "ativo" : "ativos"}
            </span>
          )}
          <ChevronDown size={18} aria-hidden="true" className="calc-avancado-seta" />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="calc-avancado-conteudo">
        <Modulo
          titulo="Módulo A — Mix de tratamentos"
          descricao="Divida o faturamento entre tratamentos diferentes (ex.: parte com alíquota zero e parte com redução de 60%)."
          ativo={avancado.mixAtivo}
          onAtivo={(ativo) =>
            atualizar({
              mixAtivo: ativo,
              mix:
                ativo && avancado.mix.length === 0
                  ? [{ tratamento: tratamentoDoSetor, pct: 1 }]
                  : avancado.mix,
            })
          }
          semEfeito={semCredito}
        >
          <ol className="calc-linhas">
            {avancado.mix.map((linha, indice) => (
              <li key={indice} className="calc-linha">
                <CampoSelecao
                  id={`calc-mix-tratamento-${indice}`}
                  rotulo={`Tratamento ${indice + 1}`}
                  valor={linha.tratamento}
                  onChange={(tratamento) =>
                    setMix(avancado.mix.map((l, i) => (i === indice ? { ...l, tratamento } : l)))
                  }
                  opcoes={
                    tratamentos.some((t) => t.valor === linha.tratamento)
                      ? tratamentos
                      : [
                          { valor: linha.tratamento, rotulo: `${linha.tratamento} (indisponível)` },
                          ...tratamentos,
                        ]
                  }
                />
                <CampoPercentual
                  id={`calc-mix-pct-${indice}`}
                  rotulo="Parte do faturamento"
                  valor={linha.pct}
                  onChange={(pct) =>
                    setMix(avancado.mix.map((l, i) => (i === indice ? { ...l, pct: pct ?? 0 } : l)))
                  }
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="calc-linha-remover"
                  aria-label={`Remover o tratamento ${indice + 1}`}
                  disabled={avancado.mix.length <= 1}
                  onClick={() => setMix(avancado.mix.filter((_, i) => i !== indice))}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ol>
          <div className="calc-modulo-acoes">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={avancado.mix.length >= data.treatments.length}
              onClick={() =>
                setMix([
                  ...avancado.mix,
                  {
                    tratamento:
                      data.treatments.find(
                        (t) => !avancado.mix.some((l) => l.tratamento === t.name),
                      )?.name ?? tratamentoDoSetor,
                    pct: Math.max(0, 1 - somaPercentuais(avancado.mix.map((l) => l.pct))),
                  },
                ])
              }
            >
              <Plus size={16} aria-hidden="true" /> Adicionar tratamento
            </Button>
          </div>
          {mixInvalido && (
            <p className="calc-soma is-erro" role="status">
              <AlertTriangle size={16} aria-hidden="true" /> Há um tratamento que não existe nesta
              versão dos parâmetros. Escolha outro para o ajuste entrar no cálculo.
            </p>
          )}
          <SomaPercentual valores={avancado.mix.map((l) => l.pct)} rotulo="Soma do faturamento" />
        </Modulo>

        <Modulo
          titulo="Módulo B — Crédito por tipo de fornecedor"
          descricao="Informe de quem você compra e quanto do crédito de IBS e CBS de fato aproveita de cada tipo de fornecedor."
          ativo={avancado.fornecedoresAtivo}
          onAtivo={(ativo) => atualizar({ fornecedoresAtivo: ativo })}
          semEfeito={semCredito}
        >
          <ol className="calc-linhas">
            {avancado.fornecedores.map((linha, indice) => (
              <li key={linha.tipo} className="calc-linha calc-linha-fornecedor">
                <p className="calc-linha-titulo">{linha.tipo}</p>
                <CampoPercentual
                  id={`calc-forn-part-${indice}`}
                  rotulo="Parte das compras"
                  valor={linha.participacao}
                  onChange={(valor) => setFornecedor(indice, { participacao: valor ?? 0 })}
                />
                <CampoPercentual
                  id={`calc-forn-cred-${indice}`}
                  rotulo="Crédito aproveitado"
                  valor={linha.credito}
                  onChange={(valor) => setFornecedor(indice, { credito: valor ?? 0 })}
                />
              </li>
            ))}
          </ol>
          <SomaPercentual
            valores={avancado.fornecedores.map((f) => f.participacao)}
            rotulo="Soma das compras"
          />
          {credFator !== null && (
            <p className="calc-modulo-resumo">
              Crédito médio aproveitado: <strong>{percent(credFator, 1)}</strong> do crédito cheio.
            </p>
          )}
          <p className="field-hint">
            Padrão conservador: fornecedores do Simples que recolhem dentro do DAS e compras sem
            nota começam com 0% de crédito. Ajuste com o que aparece nas suas notas.
          </p>
          <div className="calc-modulo-acoes">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => atualizar({ fornecedores: AVANCADO_PADRAO.fornecedores })}
            >
              Voltar ao padrão
            </Button>
          </div>
        </Modulo>

        <Modulo
          titulo="Módulo C — Vendas com ICMS-ST"
          descricao="Parte das vendas em que o ICMS já foi recolhido antes, por substituição tributária."
          ativo={avancado.stAtivo}
          onAtivo={(ativo) => atualizar({ stAtivo: ativo })}
          semEfeito={semSt}
        >
          <CampoPercentual
            id="calc-pst"
            rotulo="Parte das vendas com ICMS-ST"
            valor={avancado.pst}
            onChange={(valor) => atualizar({ pst: valor ?? 0 })}
            dica={`Sugestão inicial: ${percent(PST_PADRAO, 0)}. Confira no relatório de vendas por CFOP.`}
            className="calc-campo-curto"
          />
        </Modulo>
      </CollapsibleContent>
    </Collapsible>
  );
}
