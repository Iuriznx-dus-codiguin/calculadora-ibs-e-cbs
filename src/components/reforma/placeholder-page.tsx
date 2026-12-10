import { Construction } from "lucide-react";
export function PlaceholderPage({ title }: { title: string }) {
  return (
    <>
      <div className="page-heading">
        <div className="eyebrow">REFORMA FÁCIL</div>
        <h1>{title}</h1>
      </div>
      <div className="construction-state">
        <Construction size={38} strokeWidth={1.4} />
        <h2>Em construção</h2>
      </div>
    </>
  );
}
