import { useState, type ComponentType } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Calculator,
  ChartNoAxesCombined,
  Check,
  KeyRound,
  ListChecks,
  LockKeyhole,
  Split,
  Tags,
  type LucideProps,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { AccessForm } from "@/components/reforma/acesso/access-screen";
import { linkSeguro, type ModuleId } from "@/config/products";

export const iconesDosModulos: Record<ModuleId | "calculadora", ComponentType<LucideProps>> = {
  calculadora: Calculator,
  split: Split,
  planejamento: ChartNoAxesCombined,
  classificacao: Tags,
  comparador: ArrowLeftRight,
  checklist: ListChecks,
};

/** Diálogo "Já comprei: digitar código". */
export function DigitarCodigo({ rotulo = "Já comprei: digitar código" }: { rotulo?: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="kit-card-code">
          <KeyRound aria-hidden="true" />
          {rotulo}
        </Button>
      </DialogTrigger>
      <DialogContent className="code-dialog">
        <DialogHeader>
          <DialogTitle>Ativar código de acesso</DialogTitle>
          <DialogDescription>
            Digite o código que chegou no seu e-mail depois da compra. Ele fica salvo só neste
            navegador.
          </DialogDescription>
        </DialogHeader>
        <AccessForm additional autoFocus />
      </DialogContent>
    </Dialog>
  );
}

export interface KitCardProps {
  id: ModuleId | "calculadora";
  nome: string;
  promessa: string;
  liberado: boolean;
  /** Texto do preço do produto que libera o item ("R$ 26", "Combo PRO, R$ 37"). */
  preco: string | null;
  checkout: string;
}

/** Cartão de um item do kit: aberto (link) ou bloqueado (cadeado, promessa, preço e compra). */
export function KitCard({ id, nome, promessa, liberado, preco, checkout }: KitCardProps) {
  const Icone = iconesDosModulos[id];
  const linkCompra = linkSeguro(checkout);
  return (
    <article className={`kit-card ${liberado ? "is-unlocked" : "is-locked"}`}>
      <div className="kit-card-top">
        <span className="kit-card-icon">
          <Icone size={22} strokeWidth={1.6} aria-hidden="true" />
        </span>
        {liberado ? (
          <span className="kit-card-status is-on">
            <Check size={14} aria-hidden="true" /> Incluído
          </span>
        ) : (
          <span className="kit-card-status">
            <LockKeyhole size={14} aria-hidden="true" /> Bloqueado
          </span>
        )}
      </div>
      <h3>{nome}</h3>
      <p>{promessa}</p>
      <div className="kit-card-actions">
        {liberado ? (
          <Button asChild size="sm" variant="outline">
            {id === "calculadora" ? (
              <Link to="/calculadora">
                Abrir <ArrowRight aria-hidden="true" />
              </Link>
            ) : (
              <Link to="/modulos/$modulo" params={{ modulo: id }}>
                Abrir <ArrowRight aria-hidden="true" />
                <span className="sr-only"> {nome}</span>
              </Link>
            )}
          </Button>
        ) : (
          <>
            {preco && <strong className="kit-card-price">{preco}</strong>}
            {linkCompra ? (
              <Button asChild size="sm">
                <a href={linkCompra} target="_blank" rel="noreferrer">
                  Comprar <ArrowUpRight aria-hidden="true" />
                  <span className="sr-only"> {nome} (abre em nova aba)</span>
                </a>
              </Button>
            ) : (
              <Button size="sm" disabled title="Link de compra aguardando configuração">
                Comprar
              </Button>
            )}
            <DigitarCodigo />
          </>
        )}
      </div>
    </article>
  );
}
