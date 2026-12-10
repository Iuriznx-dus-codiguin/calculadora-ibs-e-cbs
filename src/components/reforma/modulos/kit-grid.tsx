import { useAccess } from "@/components/reforma/acesso/access-provider";
import {
  canUseCore,
  canUseModule,
  formatarPreco,
  modulos,
  precoDoModulo,
  products,
} from "@/config/products";
import { KitCard } from "./module-card";

/** Grade com a Calculadora e os cinco módulos, abertos ou com cadeado conforme o acesso. */
export function KitGrid({ incluirCalculadora = true }: { incluirCalculadora?: boolean }) {
  const { products: liberados } = useAccess();
  return (
    <div className="kit-grid">
      {incluirCalculadora && (
        <KitCard
          id="calculadora"
          nome="Calculadora IBS e CBS"
          promessa={products.core.promessa}
          liberado={canUseCore(liberados)}
          to="/calculadora"
          preco={products.core.preco === null ? null : formatarPreco(products.core.preco)}
          checkout={products.core.checkout}
        />
      )}
      {modulos.map((modulo) => (
        <KitCard
          key={modulo.id}
          id={modulo.id}
          nome={modulo.nome}
          promessa={modulo.promessa}
          liberado={canUseModule(liberados, modulo.id)}
          to="/modulos"
          preco={precoDoModulo(modulo.id)}
          checkout={products[modulo.produto].checkout}
        />
      ))}
    </div>
  );
}
