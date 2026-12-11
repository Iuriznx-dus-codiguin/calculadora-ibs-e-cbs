import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { avisarGravacao, listKeys, removeRaw } from "@/lib/reforma/storage";

/** O que cada chave guarda, para a pessoa saber o que existe no navegador. */
const O_QUE_GUARDA: { parte: string; conteudo: string }[] = [
  { parte: "Acesso", conteudo: "o resumo (hash) dos códigos ativados, nunca o código digitado" },
  { parte: "Calculadora", conteudo: "regime, setor, valores e ajustes da última simulação" },
  { parte: "Cenário e parâmetros", conteudo: "cenário escolhido e parâmetros federais ajustados" },
  { parte: "Histórico", conteudo: "até 50 simulações que você salvou, com nome e data" },
  { parte: "Módulos", conteudo: "entradas do Split payment, Planejamento, Comparador e Checklist" },
];

/**
 * Lembra, só na memória desta visita, que os dados foram apagados. Apagar o acesso troca a moldura
 * da página (app → página pública) e remonta esta tela; sem isso a confirmação sumiria.
 */
let apagadoNestaVisita = false;

/** Política de privacidade e controle dos dados guardados neste navegador. */
export function Privacidade({ comAcesso }: { comAcesso: boolean }) {
  const [chaves, setChaves] = useState<string[] | null>(null);
  const [apagado, setApagado] = useState(() => apagadoNestaVisita);

  // localStorage só existe no navegador: lido depois da montagem.
  useEffect(() => setChaves(listKeys()), []);

  const apagarTudo = () => {
    apagadoNestaVisita = true;
    for (const chave of listKeys()) {
      removeRaw(chave);
      avisarGravacao(chave);
    }
    setChaves(listKeys());
    setApagado(true);
  };

  return (
    <article className="privacidade">
      <div className="page-heading">
        <div>
          <div className="eyebrow">PRIVACIDADE</div>
          <h1>Seus dados ficam com você</h1>
          <p>Como a Calculadora Reforma Fácil trata as informações que você digita.</p>
        </div>
      </div>

      <section className="privacidade-bloco" aria-labelledby="priv-resumo">
        <h2 id="priv-resumo">Em resumo</h2>
        <ul>
          <li>
            <strong>Não coletamos dados pessoais.</strong> Não há cadastro, login, formulário de
            contato nem campo de nome, e-mail, CPF ou CNPJ.
          </li>
          <li>
            <strong>Nada do que você digita sai do seu navegador.</strong> Os cálculos, o PDF e o
            backup são feitos no próprio aparelho, sem servidor e sem banco de dados.
          </li>
          <li>
            <strong>Sem cookies, sem rastreamento e sem anúncios.</strong> A fonte do site também é
            servida pelo próprio site, sem chamadas a serviços de terceiros.
          </li>
          <li>
            <strong>Você controla tudo:</strong> pode exportar um backup no Histórico ou apagar os
            dados abaixo a qualquer momento.
          </li>
        </ul>
      </section>

      <section className="privacidade-bloco" aria-labelledby="priv-guardado">
        <h2 id="priv-guardado">O que fica guardado neste navegador</h2>
        <p>
          O app usa o armazenamento local do navegador (localStorage), sempre com chaves que começam
          com <code>rf:</code>. Essas informações ficam só neste aparelho e neste navegador:
        </p>
        <dl className="privacidade-lista">
          {O_QUE_GUARDA.map((item) => (
            <div key={item.parte}>
              <dt>{item.parte}</dt>
              <dd>{item.conteudo}</dd>
            </div>
          ))}
        </dl>
        <p className="table-note">
          Limpar os dados de navegação, usar uma janela anônima ou trocar de navegador faz o app
          começar do zero. Para levar suas simulações para outro computador, use o backup do
          Histórico.
        </p>
      </section>

      <section className="privacidade-bloco" aria-labelledby="priv-apagar">
        <h2 id="priv-apagar">Apagar os dados deste navegador</h2>
        <p role="status">
          {chaves === null
            ? "Verificando o que está salvo…"
            : chaves.length === 0
              ? apagado
                ? "Pronto: os dados do app foram apagados deste navegador."
                : "Não há dados do app salvos neste navegador."
              : `Há ${chaves.length} ${chaves.length === 1 ? "item salvo" : "itens salvos"} pelo app neste navegador.`}
        </p>
        {chaves !== null && chaves.length > 0 && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" variant="outline">
                <Trash2 aria-hidden="true" /> Apagar todos os dados do app
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Apagar todos os dados do app?</AlertDialogTitle>
                <AlertDialogDescription>
                  O histórico, as entradas das ferramentas, o checklist e o acesso serão apagados
                  deste navegador. Para usar de novo, será preciso digitar o código. Não dá para
                  desfazer: se quiser guardar algo, exporte um backup no Histórico antes.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={apagarTudo}>Apagar tudo</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
        {apagado && (
          <p>
            <a href="/">Voltar ao início</a>
          </p>
        )}
      </section>

      <section className="privacidade-bloco" aria-labelledby="priv-estimativa">
        <h2 id="priv-estimativa">Sobre os resultados</h2>
        <p>
          Os valores são estimativas educativas, baseadas na legislação e nos parâmetros da versão
          vigente. Não substituem a orientação de um contador.
        </p>
      </section>

      <p className="privacidade-rodape">
        <ShieldCheck size={17} aria-hidden="true" />
        {comAcesso ? <Link to="/">Voltar ao início</Link> : <a href="/">Voltar à tela de acesso</a>}
      </p>
    </article>
  );
}
