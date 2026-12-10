import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Home,
  Calculator,
  Layers3,
  History,
  SlidersHorizontal,
  Bell,
  ShieldCheck,
  LoaderCircle,
} from "lucide-react";
import { useAccess } from "@/components/reforma/acesso/access-provider";
import { AccessScreen, Brand } from "@/components/reforma/acesso/access-screen";
import { rotuloVersao } from "@/lib/reforma/versao";
const navigation = [
  { to: "/", label: "Início", icon: Home },
  { to: "/calculadora", label: "Calculadora", icon: Calculator },
  { to: "/modulos", label: "Módulos", icon: Layers3 },
  { to: "/historico", label: "Histórico", icon: History },
  { to: "/parametros", label: "Parâmetros", icon: SlidersHorizontal },
  { to: "/atualizacoes", label: "Atualizações", icon: Bell },
] as const;
export function AppShell({ children }: { children: ReactNode }) {
  const { ready, products, storageWarning, versao, versoesNovas, temVitalicio } = useAccess();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (!ready)
    return (
      <div className="loading-screen">
        <LoaderCircle className="animate-spin" aria-label="Carregando" role="status" />
      </div>
    );
  if (!products.length || !versao) return <AccessScreen />;
  const temNovidade = versoesNovas.length > 0 && !temVitalicio;
  const title = navigation.find((item) => item.to === pathname)?.label ?? "Reforma Fácil";
  return (
    <div className="app-layout">
      <aside className="sidebar">
        <Link to="/" className="brand-link">
          <Brand compact />
        </Link>
        <div className="sidebar-section-label">ÁREA DO KIT</div>
        <nav aria-label="Menu principal">
          {navigation.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className={`nav-item ${pathname === to ? "is-active" : ""}`}
              aria-current={pathname === to ? "page" : undefined}
            >
              <Icon size={19} />
              <span>{label}</span>
              {pathname === to && <span className="nav-dot" />}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <ShieldCheck size={20} />
          <div>
            <strong>Acesso ativado</strong>
            <span>Salvo neste navegador</span>
          </div>
        </div>
        <Link to="/atualizacoes" className="sidebar-version">
          PARÂMETROS{" "}
          <span>
            v{versao.versao}
            {temNovidade && <span className="new-dot" aria-label="Nova versão disponível" />}
          </span>
        </Link>
      </aside>
      <div className="app-main">
        <header className="app-header">
          <div className="desktop-breadcrumb">
            Reforma Fácil <span>/</span> <strong>{title}</strong>
          </div>
          <div className="mobile-brand">
            <Brand compact />
          </div>
          <span className="edition-badge">
            <span /> IBS E CBS · 2026–2033
          </span>
        </header>
        {storageWarning && (
          <div role="status" className="storage-warning">
            O navegador não permitiu salvar o acesso. Ele estará ativo apenas nesta visita.
          </div>
        )}
        <main className="page-content">{children}</main>
        <footer className="shell-footer">
          <span>Reforma Fácil — IBS e CBS</span>
          <span>Parâmetros {rotuloVersao(versao)}</span>
        </footer>
      </div>
      <nav className="mobile-nav" aria-label="Menu no celular">
        {navigation.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className={pathname === to ? "is-active" : ""}
            aria-current={pathname === to ? "page" : undefined}
          >
            <Icon size={19} />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
