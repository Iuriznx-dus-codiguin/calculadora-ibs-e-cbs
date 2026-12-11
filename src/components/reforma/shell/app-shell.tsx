import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Home,
  Calculator,
  Layers3,
  History,
  SlidersHorizontal,
  Bell,
  CalendarRange,
  ShieldCheck,
  LoaderCircle,
  Menu,
} from "lucide-react";
import { useAccess } from "@/components/reforma/acesso/access-provider";
import { AccessScreen, Brand } from "@/components/reforma/acesso/access-screen";
import { modulos } from "@/config/products";
import { rotuloVersao } from "@/lib/reforma/versao";
const navigation = [
  { to: "/", label: "Início", icon: Home, principal: true },
  { to: "/calculadora", label: "Calculadora", icon: Calculator, principal: true },
  { to: "/modulos", label: "Módulos", icon: Layers3, principal: true },
  { to: "/historico", label: "Histórico", icon: History, principal: true },
  { to: "/linha-do-tempo", label: "Linha do tempo", icon: CalendarRange, principal: false },
  { to: "/parametros", label: "Parâmetros", icon: SlidersHorizontal, principal: false },
  { to: "/atualizacoes", label: "Atualizações", icon: Bell, principal: false },
] as const;
const principais = navigation.filter((item) => item.principal);
const secundarios = navigation.filter((item) => !item.principal);

/** "page" na própria página; "true" na seção (ex.: Módulos quando a tela é /modulos/split). */
function atual(pathname: string, to: string): "page" | "true" | undefined {
  if (pathname === to) return "page";
  if (to !== "/" && pathname.startsWith(`${to}/`)) return "true";
  return undefined;
}

function tituloDa(pathname: string): { secao: string | null; titulo: string } {
  const item = navigation.find((n) => atual(pathname, n.to));
  if (!item) return { secao: null, titulo: "Reforma Fácil" };
  if (pathname === item.to) return { secao: null, titulo: item.label };
  const id = pathname.slice(item.to.length + 1);
  const modulo = modulos.find((m) => m.id === id);
  return { secao: item.label, titulo: modulo?.nome ?? "Página não encontrada" };
}

/** Única página aberta sem código de acesso. */
const ROTA_PUBLICA = "/privacidade";

/** Moldura simples para a página pública, antes do código de acesso. */
function PaginaPublica({ children }: { children: ReactNode }) {
  return (
    <div className="access-page pagina-publica">
      <header className="access-header">
        <a href="/" className="brand-link" aria-label="Reforma Fácil, voltar à tela de acesso">
          <Brand />
        </a>
      </header>
      <main id="conteudo" className="page-content">
        {children}
      </main>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { ready, products, storageWarning, versao, versoesNovas, temVitalicio } = useAccess();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (!ready)
    return (
      <div className="loading-screen">
        <LoaderCircle className="animate-spin" aria-label="Carregando" role="status" />
      </div>
    );
  if (!products.length || !versao)
    return pathname === ROTA_PUBLICA ? <PaginaPublica>{children}</PaginaPublica> : <AccessScreen />;
  const temNovidade = versoesNovas.length > 0 && !temVitalicio;
  const { secao, titulo } = tituloDa(pathname);
  return (
    <div className="app-layout">
      <a href="#conteudo" className="skip-link">
        Pular para o conteúdo
      </a>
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
              className={`nav-item ${atual(pathname, to) ? "is-active" : ""}`}
              aria-current={atual(pathname, to)}
            >
              <Icon size={19} aria-hidden="true" />
              <span>{label}</span>
              {atual(pathname, to) && <span className="nav-dot" aria-hidden="true" />}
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
            Reforma Fácil <span>/</span>{" "}
            {secao && (
              <>
                {secao} <span>/</span>{" "}
              </>
            )}
            <strong>{titulo}</strong>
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
        <main id="conteudo" tabIndex={-1} className="page-content">
          {children}
        </main>
        <footer className="shell-footer">
          <span>Reforma Fácil — IBS e CBS</span>
          <Link to="/privacidade">Privacidade</Link>
          <span>Parâmetros {rotuloVersao(versao)}</span>
        </footer>
      </div>
      <nav className="mobile-nav" aria-label="Menu no celular">
        {principais.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className={atual(pathname, to) ? "is-active" : ""}
            aria-current={atual(pathname, to)}
          >
            <Icon size={20} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
        <MenuMais pathname={pathname} temNovidade={temNovidade} />
      </nav>
    </div>
  );
}

/**
 * "Mais" do menu do celular: painel leve acima da barra, sem biblioteca de diálogo (o menu
 * fica no pacote principal). Fecha com Esc, com toque fora ou ao escolher uma opção.
 */
function MenuMais({ pathname, temNovidade }: { pathname: string; temNovidade: boolean }) {
  const [aberto, setAberto] = useState(false);
  const botaoRef = useRef<HTMLButtonElement>(null);
  const painelRef = useRef<HTMLDivElement>(null);
  const painelId = useId();

  useEffect(() => {
    if (!aberto) return;
    painelRef.current?.querySelector<HTMLElement>("a")?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAberto(false);
        botaoRef.current?.focus();
      }
    };
    const toque = (e: PointerEvent) => {
      const alvo = e.target as Node;
      if (!painelRef.current?.contains(alvo) && !botaoRef.current?.contains(alvo)) setAberto(false);
    };
    document.addEventListener("keydown", tecla);
    document.addEventListener("pointerdown", toque);
    return () => {
      document.removeEventListener("keydown", tecla);
      document.removeEventListener("pointerdown", toque);
    };
  }, [aberto]);

  return (
    <>
      <button
        ref={botaoRef}
        type="button"
        aria-expanded={aberto}
        aria-controls={painelId}
        className={secundarios.some((item) => item.to === pathname) ? "is-active" : ""}
        onClick={() => setAberto((atual) => !atual)}
      >
        <Menu size={20} aria-hidden="true" />
        <span>
          Mais
          {temNovidade && <span className="new-dot" aria-label="Nova versão disponível" />}
        </span>
      </button>
      <div ref={painelRef} id={painelId} className="mobile-mais" hidden={!aberto}>
        <nav aria-label="Mais opções">
          {secundarios.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className={`nav-item ${pathname === to ? "is-active" : ""}`}
              aria-current={pathname === to ? "page" : undefined}
              onClick={() => setAberto(false)}
            >
              <Icon size={20} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
      </div>
    </>
  );
}
