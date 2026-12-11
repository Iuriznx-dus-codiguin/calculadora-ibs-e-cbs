import { useId, useState, type KeyboardEvent } from "react";
import { Copy, FileDown, FolderOpen, Loader2, Lock, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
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
import type { VersaoParametros } from "@/data/versoes";
import { MAX_NOME_SIMULACAO, NOME_DO_TIPO, type Simulacao } from "@/lib/reforma/historico";
import { formatarItem, type Relatorio } from "./relatorio";

const dataCurta = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(
    new Date(iso),
  );

export interface CartaoProps {
  simulacao: Simulacao;
  /** Relatório recalculado, null se a pessoa não tem acesso ao tipo ou se o cálculo falhou. */
  relatorio: Relatorio | null;
  liberada: boolean;
  /** Versão usada no recálculo e versão em uso nas ferramentas. */
  versaoRecalculo: VersaoParametros;
  versaoEmUso: VersaoParametros;
  comparando: boolean;
  selecionada: boolean;
  podeSelecionar: boolean;
  gerandoPdf: boolean;
  onSelecionar: (marcada: boolean) => void;
  onAbrir: () => void;
  onPdf: () => void;
  onDuplicar: () => void;
  onRenomear: (nome: string) => boolean;
  onExcluir: () => void;
}

export function CartaoSimulacao(props: CartaoProps) {
  const { simulacao, relatorio, liberada, versaoRecalculo, versaoEmUso } = props;
  const id = useId();
  const [renomeando, setRenomeando] = useState(false);
  const [nome, setNome] = useState(simulacao.nome);
  const [erroNome, setErroNome] = useState(false);
  const versaoDiferente = versaoRecalculo.versao !== versaoEmUso.versao;
  const calculadora = simulacao.tipo === "calculadora";
  const daFerramenta = calculadora ? "da Calculadora" : `do módulo ${NOME_DO_TIPO[simulacao.tipo]}`;
  const semAcesso = calculadora
    ? "A Calculadora não está incluída nos códigos ativados neste navegador."
    : `O módulo ${NOME_DO_TIPO[simulacao.tipo]} não está incluído nos códigos ativados neste navegador.`;

  const confirmarNome = () => {
    if (props.onRenomear(nome)) {
      setRenomeando(false);
      setErroNome(false);
    } else setErroNome(true);
  };
  const teclas = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      confirmarNome();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setNome(simulacao.nome);
      setRenomeando(false);
      setErroNome(false);
    }
  };

  return (
    <article
      className={`historico-cartao ${props.selecionada ? "is-selecionada" : ""}`}
      aria-labelledby={`${id}-nome`}
    >
      <div className="historico-cartao-topo">
        <span className={`historico-tipo is-${simulacao.tipo}`}>
          {NOME_DO_TIPO[simulacao.tipo]}
        </span>
        {props.comparando && (
          <label className="historico-selecao">
            <Checkbox
              checked={props.selecionada}
              disabled={!props.podeSelecionar && !props.selecionada}
              onCheckedChange={(v) => props.onSelecionar(v === true)}
            />
            Comparar
          </label>
        )}
      </div>

      {renomeando ? (
        <div className="historico-renomear">
          <label htmlFor={`${id}-input`} className="sr-only">
            Novo nome da simulação
          </label>
          <Input
            id={`${id}-input`}
            value={nome}
            maxLength={MAX_NOME_SIMULACAO}
            onChange={(e) => {
              setNome(e.target.value);
              setErroNome(false);
            }}
            onKeyDown={teclas}
            aria-invalid={erroNome}
            aria-describedby={`${id}-dica-nome`}
            autoFocus
          />
          <p id={`${id}-dica-nome`} className={erroNome ? "field-error" : "field-hint"}>
            {erroNome ? "O nome não pode ficar vazio." : "Enter salva, Esc cancela."}
          </p>
          <div className="historico-renomear-botoes">
            <Button type="button" size="sm" onClick={confirmarNome}>
              Salvar nome
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setNome(simulacao.nome);
                setRenomeando(false);
                setErroNome(false);
              }}
            >
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <h3 id={`${id}-nome`} className="historico-nome">
          {simulacao.nome}
        </h3>
      )}

      <p className="historico-meta">
        Salva em {dataCurta(simulacao.criadaEm)} · Parâmetros v{versaoRecalculo.versao}
        {relatorio && <> · {relatorio.cenario}</>}
      </p>

      {!liberada ? (
        <p className="historico-bloqueada">
          <Lock size={15} aria-hidden="true" /> {semAcesso}
        </p>
      ) : relatorio ? (
        relatorio.destaques.length > 0 ? (
          <dl className="historico-destaques">
            {relatorio.destaques.map((d) => (
              <div key={d.chave}>
                <dt>{d.rotulo}</dt>
                <dd>{formatarItem(d)}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="historico-bloqueada">{relatorio.notas[0]}</p>
        )
      ) : (
        <p className="historico-bloqueada">Não foi possível recalcular esta simulação.</p>
      )}

      <div className="historico-acoes">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button type="button" size="sm" disabled={!liberada}>
              <FolderOpen aria-hidden="true" /> Abrir
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Abrir “{simulacao.nome}”?</AlertDialogTitle>
              <AlertDialogDescription>
                As entradas atuais {daFerramenta}, o cenário e os parâmetros em uso serão
                substituídos pelos desta simulação.
                {versaoDiferente &&
                  ` Ela foi salva com os parâmetros v${simulacao.versao} e, na ferramenta, será recalculada com a versão em uso (v${versaoEmUso.versao}).`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={props.onAbrir}>Abrir</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={props.onPdf}
          disabled={!liberada || !relatorio || props.gerandoPdf}
        >
          {props.gerandoPdf ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <FileDown aria-hidden="true" />
          )}
          PDF
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={props.onDuplicar}>
          <Copy aria-hidden="true" /> Duplicar
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            setNome(simulacao.nome);
            setRenomeando(true);
          }}
          disabled={renomeando}
        >
          <Pencil aria-hidden="true" /> Renomear
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button type="button" size="sm" variant="outline" className="historico-excluir">
              <Trash2 aria-hidden="true" /> Excluir
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir “{simulacao.nome}”?</AlertDialogTitle>
              <AlertDialogDescription>
                A simulação sai do histórico deste navegador e não dá para desfazer. Se quiser
                guardá-la, exporte um backup antes.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={props.onExcluir}>Excluir</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </article>
  );
}
