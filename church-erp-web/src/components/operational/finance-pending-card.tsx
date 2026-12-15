import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { FinancialPendingItemCard } from "@/features/finance/financial-pending-item";

type Props = {
  state: "loading_pending_items" | "empty_pending_items" | "pending_items_loaded" | "denied_or_session_invalid" | "server_error";
  items: FinancialPendingItemCard[];
  onRetry: () => void;
  onSelectItem: (id: string) => void;
  onViewReports: () => void;
};

export function FinancePendingCard({ state, items, onRetry, onSelectItem, onViewReports }: Props) {
  return <Card className="h-56 min-w-0 overflow-y-auto p-4" tabIndex={0} aria-label="Pendências de revisão">
    <h2 className="text-base font-semibold">Pendências de revisão</h2>
    <p className="mt-1 text-sm text-[color:var(--color-muted)]">O que precisa de resposta</p>
    {state === "loading_pending_items" ? <p role="status" className="mt-4 text-sm text-[color:var(--color-muted)]">Carregando pendências financeiras...</p>
      : state === "server_error" || state === "denied_or_session_invalid" ? <div role="alert" className="mt-4 text-sm"><p>Não foi possível carregar as pendências.</p><Button type="button" size="sm" variant="secondary" className="mt-3" onClick={onRetry}>Tentar novamente</Button></div>
      : items.length === 0 ? <div className="mt-4"><p className="text-sm text-[color:var(--color-muted)]">Não há pendências abertas no momento.</p><Button type="button" variant="secondary" size="sm" className="mt-4" onClick={onViewReports}>Ver fechamento</Button></div>
      : <ul className="mt-3 space-y-3">{items.map((item) => <li key={item.id} className="border-t border-[color:var(--color-border)] pt-3"><p className="text-sm font-semibold">{item.label}</p><p className="mt-1 text-sm text-[color:var(--color-muted)]">{item.context}</p><Button type="button" variant="ghost" size="sm" className="mt-1 px-0" onClick={() => onSelectItem(item.id)}>{item.cta_label}</Button></li>)}</ul>}
  </Card>;
}
