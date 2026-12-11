import { Component, Suspense, lazy, type ComponentType, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowUpRight, LockKeyhole, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccess } from "@/components/reforma/acesso/access-provider";
import {
  canUseModule,
  linkSeguro,
  moduloPorId,
  modulos,
  precoDoModulo,
  products,
  type ModuleId,
} from "@/config/products";
import { DigitarCodigo, iconesDosModulos } from "./module-card";

/**
 * Cada módulo pago vira um pedaço separado do código (React.lazy): quem não tem o módulo
 * nunca baixa o conteúdo dele, só a tela de cadeado.
 */
const telas: Record<ModuleId, ComponentType> = {
  split: lazy(() =>
    import("@/components/reforma/split/split").then((m) => ({ default: m.SplitPayment })),
  ),
  planejamento: lazy(() =>
    import("@/components/reforma/planejamento/planejamento").then((m) => ({
      default: m.Planejamento,
    })),
  ),
  classificacao: lazy(() =>
    import("@/components/reforma/classificacao/classificacao").then((m) => ({
      default: m.Classificacao,
    })),
  ),
  comparador: lazy(() =>
    import("@/components/reforma/comparador/comparador").then((m) => ({ default: m.Comparador })),
  ),
  checklist: lazy(() =>
    import("@/components/reforma/checklist/checklist").then((m) => ({ default: m.Checklist })),
  ),
};

/** Falha ao baixar o pedaço do módulo (rede caiu, versão nova publicada). */
class ErroAoCarregar extends Component<{ children: ReactNode }, { erro: boolean }> {
  override state = { erro: false };
  static getDerivedStateFromError() {
    return { erro: true };
  }
  override render() {
    if (!this.state.erro) return this.props.children;
    return (
      <div className="modulo-estado" role="alert">
        <h2>Não foi possível abrir este módulo</h2>
        <p>Confira a conexão com a internet e recarregue a página. Seus dados continuam salvos.</p>
        <Button type="button" onClick={() => window.location.reload()}>
          <RefreshCw aria-hidden="true" /> Recarregar
        </Button>
      </div>
    );
  }
}

function Carregando({ nome }: { nome: string }) {
  return (
    <div role="status" aria-label={`Carregando ${nome}`} className="modulo-carregando">
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-[280px] w-full" />
      <Skeleton className="h-[180px] w-full" />
    </div>
  );
}

/** Tela de cadeado: mostra a promessa e o preço, nunca o conteúdo do módulo. */
export function ModuloBloqueado({ id }: { id: ModuleId }) {
  const modulo = moduloPorId(id);
  const produto = products[modulo.produto];
  const preco = precoDoModulo(id);
  const linkCompra = linkSeguro(produto.checkout);
  const Icone = iconesDosModulos[id];
  const doCombo = modulos.filter((m) => m.produto === modulo.produto && m.id !== id);
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">MÓDULO DO KIT</div>
          <h1>{modulo.nome}</h1>
        </div>
      </div>
      <section className="modulo-bloqueado" aria-labelledby="modulo-bloqueado-titulo">
        <span className="modulo-bloqueado-icone" aria-hidden="true">
          <Icone size={28} strokeWidth={1.6} />
          <LockKeyhole size={16} className="modulo-bloqueado-cadeado" />
        </span>
        <h2 id="modulo-bloqueado-titulo">Este módulo não está incluído nos seus códigos</h2>
        <p className="modulo-bloqueado-promessa">{modulo.promessa}</p>
        {doCombo.length > 0 && (
          <p className="modulo-bloqueado-combo">
            O {produto.nome} também libera {doCombo.map((m) => m.nome).join(" e ")}.
          </p>
        )}
        {preco && <strong className="modulo-bloqueado-preco">{preco}</strong>}
        <div className="modulo-bloqueado-acoes">
          {linkCompra ? (
            <Button asChild>
              <a href={linkCompra} target="_blank" rel="noreferrer">
                Comprar {produto.nome} <ArrowUpRight aria-hidden="true" />
                <span className="sr-only"> (abre em nova aba)</span>
              </a>
            </Button>
          ) : (
            <Button disabled title="Link de compra aguardando configuração">
              Comprar
            </Button>
          )}
          <DigitarCodigo />
        </div>
        <Link to="/modulos" className="modulo-voltar">
          <ArrowLeft size={16} aria-hidden="true" /> Ver todos os módulos
        </Link>
      </section>
    </>
  );
}

export function ModuloPagina({ id }: { id: ModuleId }) {
  const { products: ativos } = useAccess();
  if (!canUseModule(ativos, id)) return <ModuloBloqueado id={id} />;
  const Tela = telas[id];
  return (
    <ErroAoCarregar>
      <Suspense fallback={<Carregando nome={moduloPorId(id).nome} />}>
        <Tela />
      </Suspense>
    </ErroAoCarregar>
  );
}
