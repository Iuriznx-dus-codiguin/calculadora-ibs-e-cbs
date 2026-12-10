import { useEffect, useId, useState } from "react";
import { Input } from "@/components/ui/input";
import {
  CampoDinheiro,
  CampoNumero,
  CampoPercentual,
  CampoSelecao,
} from "@/components/reforma/comum/campos";
import { TIPOS_ITEM, TRIBUTOS_ATUAIS, type ItemComparador } from "@/lib/reforma/modulos/comparador";

const MAX_NOME = 80;

/** Nome do item: só vai para o estado quando não está vazio (o esquema exige um nome). */
function CampoNome({
  id,
  valor,
  onChange,
}: {
  id: string;
  valor: string;
  onChange: (valor: string) => void;
}) {
  const [texto, setTexto] = useState(valor);
  const erroId = useId();
  useEffect(() => setTexto(valor), [valor]);
  const vazio = texto.trim() === "";
  return (
    <div className="field comp-campo-nome">
      <label htmlFor={id}>Nome do item</label>
      <Input
        id={id}
        value={texto}
        maxLength={MAX_NOME}
        autoComplete="off"
        aria-invalid={vazio || undefined}
        aria-describedby={vazio ? erroId : undefined}
        onChange={(e) => {
          setTexto(e.target.value);
          if (e.target.value.trim()) onChange(e.target.value.trim());
        }}
        onBlur={() => {
          if (vazio) setTexto(valor);
        }}
      />
      {vazio && (
        <p id={erroId} className="field-error" role="alert">
          Dê um nome ao item. Ao sair do campo, o nome anterior volta.
        </p>
      )}
    </div>
  );
}

export function ItemCampos({
  item,
  tratamentos,
  onChange,
}: {
  item: ItemComparador;
  tratamentos: string[];
  onChange: (parcial: Partial<ItemComparador>) => void;
}) {
  const base = `comp-${item.id}`;
  const opcoesTratamento = (
    tratamentos.includes(item.tratamento) ? tratamentos : [item.tratamento, ...tratamentos]
  ).map((t) => ({
    valor: t,
    rotulo: tratamentos.includes(t) ? t : `${t} (indisponível)`,
  }));
  return (
    <div className="comp-campos">
      <CampoNome id={`${base}-nome`} valor={item.nome} onChange={(nome) => onChange({ nome })} />
      <CampoSelecao
        id={`${base}-tipo`}
        rotulo="Tipo"
        valor={item.tipo}
        onChange={(tipo) => onChange({ tipo })}
        opcoes={TIPOS_ITEM.map((valor) => ({ valor, rotulo: valor }))}
      />
      <CampoSelecao
        id={`${base}-tratamento`}
        rotulo="Tratamento na reforma"
        valor={item.tratamento}
        onChange={(tratamento) => onChange({ tratamento })}
        opcoes={opcoesTratamento}
        className="calc-campo-largo"
      />
      <CampoDinheiro
        id={`${base}-preco`}
        rotulo="Preço de venda (unidade)"
        valor={item.preco}
        onChange={(preco) => onChange({ preco })}
        dica="Sem IBS e CBS."
      />
      <CampoDinheiro
        id={`${base}-custo`}
        rotulo="Custo com crédito (unidade)"
        valor={item.custo}
        onChange={(custo) => onChange({ custo })}
        dica="Insumos e mercadorias comprados com nota."
      />
      <CampoNumero
        id={`${base}-qtd`}
        rotulo="Quantidade por mês"
        valor={item.qtd}
        onChange={(qtd) => onChange({ qtd })}
        casas={2}
      />
      <CampoSelecao
        id={`${base}-tributo`}
        rotulo="Tributo atual sobre a venda"
        valor={item.tributoAtual}
        onChange={(tributoAtual) => onChange({ tributoAtual })}
        opcoes={TRIBUTOS_ATUAIS.map((valor) => ({ valor, rotulo: valor }))}
      />
      <CampoPercentual
        id={`${base}-aliq`}
        rotulo={`Alíquota de ${item.tributoAtual === "Nenhum" ? "ICMS ou ISS" : item.tributoAtual}`}
        valor={item.aliqAtual}
        onChange={(aliqAtual) => onChange({ aliqAtual: aliqAtual ?? 0 })}
        desabilitado={item.tributoAtual === "Nenhum"}
      />
      <CampoPercentual
        id={`${base}-ipi`}
        rotulo="IPI"
        valor={item.ipi}
        onChange={(ipi) => onChange({ ipi: ipi ?? 0 })}
        dica="Deixe 0 se o item não tem IPI."
      />
    </div>
  );
}
