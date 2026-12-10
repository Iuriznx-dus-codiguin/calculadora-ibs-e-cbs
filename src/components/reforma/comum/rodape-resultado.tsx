import { ShieldCheck } from "lucide-react";
import { avisoEducativo } from "@/lib/reforma/format";

/** Rodapé obrigatório das telas de resultado, com a data de referência da versão em uso. */
export function RodapeResultado({ dataReferencia }: { dataReferencia: string }) {
  return (
    <div className="educational-notice">
      <ShieldCheck size={19} aria-hidden="true" />
      <p>{avisoEducativo(dataReferencia)}</p>
    </div>
  );
}
