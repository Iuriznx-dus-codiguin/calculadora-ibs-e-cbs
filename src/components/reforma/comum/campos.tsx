import { useEffect, useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { lerNumero, numero, numeroAte } from "@/lib/reforma/format";

interface CampoBase {
  id: string;
  /** Texto do rótulo; pode levar um trecho só para leitores de tela (ex.: o meio de pagamento da linha). */
  rotulo: ReactNode;
  /** Texto de ajuda abaixo do campo. */
  dica?: ReactNode;
  /** Ids de outros elementos que descrevem o campo (ex.: avisos de elegibilidade). */
  descritoPor?: string[] | undefined;
  className?: string | undefined;
}

const formatarDinheiro = (v: number) => numero(v, 2);
const formatarPercentual = (v: number | null) =>
  v === null ? "" : numero(v * 100, Number.isInteger(Math.round(v * 10000) / 100) ? 0 : 2);

function idsDescricao(...ids: (string | false | undefined)[]) {
  const lista = ids.filter(Boolean).join(" ");
  return lista || undefined;
}

/** Valor em reais, digitado em pt-BR. Atualiza a cada tecla válida e reformata ao sair. */
export function CampoDinheiro({
  id,
  rotulo,
  valor,
  onChange,
  dica,
  descritoPor = [],
  className,
}: CampoBase & { valor: number; onChange: (valor: number) => void }) {
  const [texto, setTexto] = useState(() => formatarDinheiro(valor));
  const [erro, setErro] = useState(false);
  const dicaId = useId();
  const erroId = useId();
  useEffect(() => {
    // Sincroniza quando o valor muda por fora (restaurar, abrir simulação).
    setTexto((atual) => (lerNumero(atual) === valor ? atual : formatarDinheiro(valor)));
  }, [valor]);
  return (
    <div className={`field ${className ?? ""}`}>
      <label htmlFor={id}>{rotulo}</label>
      <div className="money-field">
        <span aria-hidden="true">R$</span>
        <Input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={texto}
          aria-invalid={erro || undefined}
          aria-describedby={idsDescricao(dica ? dicaId : false, erro && erroId, ...descritoPor)}
          onChange={(e) => {
            const bruto = e.target.value.replace(/[^\d.,]/g, "");
            setTexto(bruto);
            const lido = lerNumero(bruto);
            const valido = lido !== null && lido >= 0 && lido <= 1e12;
            setErro(bruto !== "" && !valido);
            if (valido) onChange(lido);
            else if (bruto === "") onChange(0);
          }}
          onBlur={() => {
            const lido = lerNumero(texto);
            if (lido !== null && lido >= 0) setTexto(formatarDinheiro(lido));
          }}
        />
      </div>
      {dica && (
        <p id={dicaId} className="field-hint">
          {dica}
        </p>
      )}
      {erro && (
        <p id={erroId} className="field-error" role="alert">
          Digite um valor em reais, como 12.500,00.
        </p>
      )}
    </div>
  );
}

/**
 * Percentual digitado como "18,5" e guardado como decimal (0,185). Com `permiteVazio`, campo
 * vazio vira null (ex.: "usar o padrão do setor").
 */
export function CampoPercentual({
  id,
  rotulo,
  valor,
  onChange,
  dica,
  descritoPor = [],
  placeholder,
  permiteVazio = false,
  maximo = 1,
  className,
  desabilitado = false,
}: CampoBase & {
  valor: number | null;
  onChange: (valor: number | null) => void;
  placeholder?: string | undefined;
  permiteVazio?: boolean;
  /** Máximo em decimal (1 = 100%). */
  maximo?: number;
  desabilitado?: boolean;
}) {
  const [texto, setTexto] = useState(() => formatarPercentual(valor));
  const [erro, setErro] = useState(false);
  const dicaId = useId();
  const erroId = useId();
  useEffect(() => {
    setTexto((atual) => {
      const lido = lerNumero(atual);
      return (lido === null ? null : lido / 100) === valor ? atual : formatarPercentual(valor);
    });
  }, [valor]);
  return (
    <div className={`field ${className ?? ""}`}>
      <label htmlFor={id}>{rotulo}</label>
      <div className="percent-field">
        <Input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={texto}
          placeholder={placeholder}
          disabled={desabilitado}
          aria-invalid={erro || undefined}
          aria-describedby={idsDescricao(dica ? dicaId : false, erro && erroId, ...descritoPor)}
          onChange={(e) => {
            const bruto = e.target.value.replace(/[^\d.,]/g, "");
            setTexto(bruto);
            if (bruto === "") {
              setErro(false);
              onChange(permiteVazio ? null : 0);
              return;
            }
            const lido = lerNumero(bruto);
            const valido = lido !== null && lido >= 0 && lido / 100 <= maximo;
            setErro(!valido);
            if (valido) onChange(lido / 100);
          }}
          onBlur={() => {
            const lido = lerNumero(texto);
            if (lido !== null && lido >= 0 && lido / 100 <= maximo)
              setTexto(formatarPercentual(lido / 100));
          }}
        />
        <span aria-hidden="true">%</span>
      </div>
      {dica && (
        <p id={dicaId} className="field-hint">
          {dica}
        </p>
      )}
      {erro && (
        <p id={erroId} className="field-error" role="alert">
          Digite um percentual entre 0 e {numero(maximo * 100)}.
        </p>
      )}
    </div>
  );
}

export function CampoSelecao<T extends string | number>({
  id,
  rotulo,
  valor,
  onChange,
  opcoes,
  dica,
  descritoPor = [],
  className,
  desabilitado = false,
}: CampoBase & {
  valor: T;
  onChange: (valor: T) => void;
  opcoes: { valor: T; rotulo: string }[];
  desabilitado?: boolean;
}) {
  const dicaId = useId();
  return (
    <div className={`field ${className ?? ""}`}>
      <label htmlFor={id}>{rotulo}</label>
      <div className="select-wrap">
        <select
          id={id}
          value={String(valor)}
          disabled={desabilitado}
          aria-describedby={idsDescricao(dica ? dicaId : false, ...descritoPor)}
          onChange={(e) => {
            const escolhida = opcoes.find((o) => String(o.valor) === e.target.value);
            if (escolhida) onChange(escolhida.valor);
          }}
        >
          {opcoes.map((opcao) => (
            <option key={String(opcao.valor)} value={String(opcao.valor)}>
              {opcao.rotulo}
            </option>
          ))}
        </select>
        <ChevronDown size={15} aria-hidden="true" />
      </div>
      {dica && (
        <p id={dicaId} className="field-hint">
          {dica}
        </p>
      )}
    </div>
  );
}

/** Número inteiro (dias, quantidades) ou com até `casas` decimais, com unidade opcional à direita. */
export function CampoNumero({
  id,
  rotulo,
  valor,
  onChange,
  dica,
  descritoPor = [],
  className,
  unidade,
  maximo = 1e9,
  casas = 0,
}: CampoBase & {
  valor: number;
  onChange: (valor: number) => void;
  unidade?: string | undefined;
  maximo?: number;
  /** Casas decimais aceitas (0 = inteiro). */
  casas?: number;
}) {
  const formatar = (v: number) => numeroAte(v, casas);
  const [texto, setTexto] = useState(() => formatar(valor));
  const [erro, setErro] = useState(false);
  const dicaId = useId();
  const erroId = useId();
  useEffect(() => {
    setTexto((atual) => (lerNumero(atual) === valor ? atual : numeroAte(valor, casas)));
  }, [valor, casas]);
  return (
    <div className={`field ${className ?? ""}`}>
      <label htmlFor={id}>{rotulo}</label>
      <div className={unidade ? "percent-field tem-unidade" : undefined}>
        <Input
          id={id}
          inputMode={casas ? "decimal" : "numeric"}
          autoComplete="off"
          value={texto}
          aria-invalid={erro || undefined}
          aria-describedby={idsDescricao(dica ? dicaId : false, erro && erroId, ...descritoPor)}
          onChange={(e) => {
            const bruto = e.target.value.replace(casas ? /[^\d.,]/g : /[^\d.]/g, "");
            setTexto(bruto);
            if (bruto === "") {
              setErro(false);
              onChange(0);
              return;
            }
            const lido = lerNumero(bruto);
            const valido =
              lido !== null && lido >= 0 && lido <= maximo && (casas > 0 || Number.isInteger(lido));
            setErro(!valido);
            if (valido) onChange(lido);
          }}
          onBlur={() => {
            const lido = lerNumero(texto);
            if (lido !== null && lido >= 0 && lido <= maximo) setTexto(formatar(lido));
          }}
        />
        {unidade && <span aria-hidden="true">{unidade}</span>}
      </div>
      {dica && (
        <p id={dicaId} className="field-hint">
          {dica}
        </p>
      )}
      {erro && (
        <p id={erroId} className="field-error" role="alert">
          Digite um número {casas ? "" : "inteiro "}entre 0 e {numero(maximo)}.
        </p>
      )}
    </div>
  );
}
