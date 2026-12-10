import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAccess } from "@/components/reforma/acesso/access-provider";
import { formatarPreco, linkSeguro, products } from "@/config/products";
import { rotuloVersao } from "@/lib/reforma/versao";

/** Botão de compra do Acesso Vitalício (desativado enquanto o checkout não estiver configurado). */
export function BotaoVitalicio({ compacto = false }: { compacto?: boolean }) {
  const { lifetime } = products;
  const link = linkSeguro(lifetime.checkout);
  const preco = lifetime.preco === null ? "" : ` · ${formatarPreco(lifetime.preco)}`;
  const rotulo = `Quero o ${lifetime.nome}${preco}`;
  if (!link)
    return (
      <Button
        size={compacto ? "sm" : "default"}
        disabled
        title="Link de compra aguardando configuração"
      >
        {rotulo}
      </Button>
    );
  return (
    <Button asChild size={compacto ? "sm" : "default"}>
      <a href={link} target="_blank" rel="noreferrer">
        {rotulo} <ArrowUpRight aria-hidden="true" />
        <span className="sr-only"> (abre em nova aba)</span>
      </a>
    </Button>
  );
}

/** Aviso de versão de parâmetros mais nova que a incluída no código do usuário. */
export function VersionBanner() {
  const { versao, versoesNovas, temVitalicio } = useAccess();
  const nova = versoesNovas.at(-1);
  if (!versao || !nova || temVitalicio) return null;
  return (
    <section className="version-banner" aria-labelledby="version-banner-title">
      <Sparkles size={20} aria-hidden="true" />
      <div>
        <h2 id="version-banner-title">Nova versão dos parâmetros: {rotuloVersao(nova)}</h2>
        <p>
          Seu código inclui até a v{versao.versao}, que continua funcionando normalmente. Com o{" "}
          {products.lifetime.nome} você passa a usar esta e todas as próximas versões, sem comprar
          de novo.
        </p>
        <div className="version-banner-actions">
          <BotaoVitalicio compacto />
          <Button asChild size="sm" variant="ghost">
            <Link to="/atualizacoes">Ver o que mudou</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
