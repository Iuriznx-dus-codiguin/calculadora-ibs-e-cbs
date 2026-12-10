import {
  LockKeyhole,
  Check,
  Split,
  ChartNoAxesCombined,
  Tags,
  ListChecks,
  ArrowLeftRight,
  ArrowUpRight,
} from "lucide-react";
import { canUseModule, products as productConfig, type ModuleId } from "@/config/products";
import { useAccess } from "@/components/reforma/acesso/access-provider";
import { AccessForm } from "@/components/reforma/acesso/access-screen";
import { Button } from "@/components/ui/button";
const modules = [
  { id: "split", name: "Split payment", icon: Split },
  { id: "planejamento", name: "Planejamento tributário", icon: ChartNoAxesCombined },
  { id: "classificacao", name: "Classificação", icon: Tags },
  { id: "checklist", name: "Checklist", icon: ListChecks },
  { id: "comparador", name: "Comparador", icon: ArrowLeftRight },
] satisfies { id: ModuleId; name: string; icon: typeof Split }[];
export function Modules() {
  const { products } = useAccess();
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">ÁREA DO KIT</div>
          <h1>Módulos</h1>
        </div>
        <span className="reference-date">Em construção</span>
      </div>
      <div className="modules-grid">
        {modules.map((module) => {
          const unlocked = canUseModule(products, module.id);
          const checkout =
            productConfig[
              module.id === "split" || module.id === "planejamento" ? module.id : "combo_pro"
            ].checkout;
          return (
            <article className="module-card" key={module.id}>
              <div className="module-top">
                <span className="module-icon">
                  <module.icon size={25} strokeWidth={1.5} />
                </span>
                {unlocked ? (
                  <Check className="text-primary" size={18} aria-label="Incluído no seu acesso" />
                ) : (
                  <LockKeyhole size={17} aria-label="Bloqueado" />
                )}
              </div>
              <h2>{module.name}</h2>
              <span className="module-status">
                {unlocked ? "Em construção" : "Não incluído no seu acesso"}
              </span>
              {!unlocked && checkout && (
                <Button asChild variant="link">
                  <a href={checkout} target="_blank" rel="noreferrer">
                    Conhecer módulo <ArrowUpRight />
                  </a>
                </Button>
              )}
            </article>
          );
        })}
      </div>
      <section className="activate-section">
        <AccessForm additional />
      </section>
    </>
  );
}
