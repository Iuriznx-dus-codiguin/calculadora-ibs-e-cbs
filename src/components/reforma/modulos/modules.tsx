import { AccessForm } from "@/components/reforma/acesso/access-screen";
import { KitGrid } from "./kit-grid";

export function Modules() {
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">ÁREA DO KIT</div>
          <h1>Módulos</h1>
          <p>Ferramentas extras do kit. Os módulos com cadeado podem ser comprados à parte.</p>
        </div>
      </div>
      <KitGrid incluirCalculadora={false} />
      <section className="activate-section" aria-label="Ativar outro código">
        <AccessForm additional />
      </section>
    </>
  );
}
