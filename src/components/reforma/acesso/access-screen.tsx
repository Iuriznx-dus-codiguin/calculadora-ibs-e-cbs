import { useId, useState, type FormEvent } from "react";
import {
  ArrowRight,
  KeyRound,
  ShieldCheck,
  Calculator,
  ArrowUpRight,
  LoaderCircle,
  LockKeyhole,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccess } from "./access-provider";
import { kitUrl, linkSeguro, products } from "@/config/products";
import { versaoMaisRecente } from "@/lib/reforma/versao";
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand ${compact ? "brand-compact" : ""}`}>
      <span className="brand-icon">
        <Calculator strokeWidth={1.8} />
      </span>
      <div>
        <strong>
          Reforma<span>Fácil</span>
        </strong>
        <small>CALCULADORA · IBS E CBS</small>
      </div>
    </div>
  );
}
export function AccessForm({
  additional = false,
  onActivated,
  autoFocus = false,
}: {
  additional?: boolean;
  onActivated?: () => void;
  autoFocus?: boolean;
}) {
  const { activate } = useAccess();
  const inputId = useId();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const result = await activate(code);
      setCode("");
      const nomes = result.produtos.map((id) => products[id].nome).join(", ");
      setSuccess(
        result.status === "ja-ativo"
          ? "Este código já estava ativo neste navegador."
          : `Código ativado: ${nomes}.`,
      );
      onActivated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível validar. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  const errorId = `${inputId}-erro`;
  return (
    <form onSubmit={submit} className="access-form" noValidate>
      <label htmlFor={inputId}>
        {additional
          ? "Ativar outro código de acesso"
          : "Digite o código de acesso que você recebeu por e-mail"}
      </label>
      <div className="code-field">
        <KeyRound size={18} aria-hidden="true" />
        <Input
          id={inputId}
          name="codigo"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setSuccess("");
            setError("");
          }}
          placeholder="SEU-CÓDIGO-DE-ACESSO"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          autoFocus={autoFocus}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
      </div>
      {error && (
        <p id={errorId} className="form-error" role="alert">
          {error}
        </p>
      )}
      {success && additional && (
        <p className="form-success" role="status">
          {success}
        </p>
      )}
      <Button type="submit" size="lg" disabled={busy || !code.trim()} className="access-submit">
        {busy ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
        {busy ? "Validando código…" : additional ? "Ativar código" : "Acessar calculadora"}
        <ArrowRight aria-hidden="true" />
      </Button>
    </form>
  );
}
export function AccessScreen() {
  return (
    <main className="access-page">
      <header className="access-header">
        <Brand />
        <span className="version-label">
          EDIÇÃO 2026 <span>·</span> v{versaoMaisRecente().versao}
        </span>
      </header>
      <div className="access-layout">
        <section className="access-intro">
          <div className="eyebrow">
            <span /> REFORMA TRIBUTÁRIA
          </div>
          <h1>
            Calculadora
            <br />
            Reforma Fácil<span>IBS e CBS</span>
          </h1>
          <div className="intro-rule" />
          <p>
            Seu próximo passo começa
            <br />
            com números claros.
          </p>
          <div className="access-visual" aria-hidden="true">
            <div className="visual-top">
              <Calculator size={22} />
              <span>HOJE → 2033</span>
            </div>
            <div className="visual-bars">
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
            <div className="visual-bottom">
              <span>REFORMA TRIBUTÁRIA</span>
              <ArrowUpRight size={20} />
            </div>
          </div>
        </section>
        <section className="access-panel">
          <span className="access-lock">
            <LockKeyhole size={25} strokeWidth={1.5} />
          </span>
          <div className="eyebrow">SEU ACESSO AO KIT</div>
          <h2>Vamos começar?</h2>
          <AccessForm />
          <div className="access-trust">
            <ShieldCheck size={17} />
            <span>Sem conta. Seu acesso fica neste navegador.</span>
          </div>
          <div className="access-kit">
            {linkSeguro(kitUrl) ? (
              <a href={linkSeguro(kitUrl) ?? undefined} target="_blank" rel="noreferrer">
                Ainda não tem acesso?{" "}
                <strong>
                  Conheça o kit <ArrowUpRight size={14} />
                </strong>
              </a>
            ) : (
              <span aria-disabled="true">
                Ainda não tem acesso?{" "}
                <strong title="Link do kit aguardando configuração">
                  Conheça o kit <ArrowUpRight size={14} />
                </strong>
              </span>
            )}
          </div>
        </section>
      </div>
      <footer className="access-footer">
        <span>Reforma Fácil — IBS e CBS</span>
        <a href="/privacidade">Privacidade</a>
        <span>Legislação de referência · {versaoMaisRecente().data}</span>
      </footer>
    </main>
  );
}
