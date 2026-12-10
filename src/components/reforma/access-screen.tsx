import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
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
import { kitUrl } from "@/config/products";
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
export function AccessForm({ additional = false }: { additional?: boolean }) {
  const { activate } = useAccess();
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await activate(code);
      setCode("");
      setSuccess(true);
      if (!additional) await navigate({ to: "/calculadora" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível validar. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="access-form">
      <label htmlFor="access-code">
        {additional
          ? "Ativar outro código de acesso"
          : "Digite o código de acesso que você recebeu por e-mail"}
      </label>
      <div className="code-field">
        <KeyRound size={18} />
        <Input
          id="access-code"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setSuccess(false);
          }}
          placeholder="SEU-CÓDIGO-DE-ACESSO"
          autoComplete="off"
          required
          aria-describedby={error ? "access-error" : undefined}
        />
      </div>
      {error && (
        <p id="access-error" className="form-error" role="alert">
          {error}
        </p>
      )}
      {success && additional && (
        <p className="text-primary" role="status">
          Código ativado.
        </p>
      )}
      <Button type="submit" size="lg" disabled={busy || !code.trim()} className="access-submit">
        {busy ? <LoaderCircle className="animate-spin" /> : null}
        {busy ? "Validando código…" : additional ? "Ativar código" : "Acessar calculadora"}
        <ArrowRight />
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
          EDIÇÃO 2026 <span>·</span> v1.1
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
            {kitUrl ? (
              <a href={kitUrl} target="_blank" rel="noreferrer">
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
        <span>Legislação de referência · 09/12/2026</span>
      </footer>
    </main>
  );
}
