import { BadgeCheck, CalendarDays, LockKeyhole } from "lucide-react";
import { useAccess } from "@/components/reforma/acesso/access-provider";
import { products } from "@/config/products";
import { versoes } from "@/data/versoes";
import { compararVersoes, rotuloVersao } from "@/lib/reforma/versao";
import { BotaoVitalicio } from "./version-banner";

export function Atualizacoes() {
  const { versao, maisRecente, temVitalicio } = useAccess();
  const lista = [...versoes].reverse();
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">PARÂMETROS DA CALCULADORA</div>
          <h1>Atualizações</h1>
          <p>
            As alíquotas e regras mudam conforme a legislação e as decisões oficiais. Cada versão
            registra o que mudou.
          </p>
        </div>
      </div>
      {versao && (
        <section className="updates-status" aria-label="Versão em uso">
          <BadgeCheck size={22} aria-hidden="true" />
          <div>
            <h2>Você usa a {rotuloVersao(versao)}</h2>
            <p>
              {temVitalicio
                ? `Com o ${products.lifetime.nome}, a calculadora passa a usar cada versão nova automaticamente.`
                : `Seu código inclui até a v${versao.versao}. Versões mais novas ficam disponíveis com o ${products.lifetime.nome}.`}
            </p>
          </div>
        </section>
      )}
      <ol className="updates-list">
        {lista.map((item) => {
          const emUso = versao?.versao === item.versao;
          const naoIncluida = versao ? compararVersoes(item.versao, versao.versao) > 0 : false;
          return (
            <li key={item.versao} className={`update-item ${emUso ? "is-current" : ""}`}>
              <div className="update-head">
                <h2>v{item.versao}</h2>
                <span className="update-date">
                  <CalendarDays size={14} aria-hidden="true" /> {item.data}
                </span>
                {item.versao === maisRecente.versao && (
                  <span className="update-badge">Mais recente</span>
                )}
                {emUso && <span className="update-badge is-current">Em uso</span>}
                {naoIncluida && (
                  <span className="update-badge is-locked">
                    <LockKeyhole size={12} aria-hidden="true" /> Não incluída no seu código
                  </span>
                )}
              </div>
              <ul>
                {item.changelog.map((linha) => (
                  <li key={linha}>{linha}</li>
                ))}
              </ul>
              {naoIncluida && !temVitalicio && (
                <div className="update-cta">
                  <BotaoVitalicio compacto />
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
