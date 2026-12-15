"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { TreasuryEntryForm } from "@/components/operational/treasury-entry-form";
import { FinancialEntryHistoryDialog } from "@/components/operational/financial-entry-history-dialog";
import { Button } from "@/components/ui/button";
import { DataGrid } from "@/components/ui/data-grid";
import { DeleteConfirmation } from "@/components/ui/delete-confirmation";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RowActions } from "@/components/ui/row-actions";
import { TableCell } from "@/components/ui/table";
import type { FinancialEntriesResponse, FinancialEntryAuditRecord, FinancialEntryAuditsResponse, FinancialEntryListItem, FinancialEntryType } from "@/features/finance/financial-entry";
import type { FinancialPendingItemSelection } from "@/features/finance/financial-pending-item";

type Column = "date" | "counterparty" | "category" | "center" | "amount";
const columns: { key: Column; label: string }[] = [
  { key: "date", label: "Data" }, { key: "counterparty", label: "Contraparte" }, { key: "category", label: "Classificação" }, { key: "center", label: "Setor" }, { key: "amount", label: "Valor" },
];
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
const amount = (value: string) => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value));
function columnValue(row: FinancialEntryListItem, column: Column): string {
  switch (column) {
    case "date": return row.created_at;
    case "counterparty": return row.counterparty_name;
    case "category": return row.financial_category_name ?? "";
    case "center": return row.cost_center_name;
    case "amount": return row.amount;
  }
}

type Props = {
  entryType: FinancialEntryType;
  pendingSelection: FinancialPendingItemSelection | null;
  onEntryMutation: () => void | Promise<void>;
  onPendingResolution: () => void | Promise<void>;
  onPendingSelectionCleared: () => void;
};

export function FinancialEntryGrid({ entryType, pendingSelection, onEntryMutation, onPendingResolution, onPendingSelectionCleared }: Props) {
  const [entries, setEntries] = useState<FinancialEntryListItem[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [filters, setFilters] = useState({ date: "", counterparty: "", category: "", center: "", amount: "" });
  const [sortColumn, setSortColumn] = useState<Column>("date");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<FinancialEntryListItem | null>(null);
  const [deleting, setDeleting] = useState<FinancialEntryListItem | null>(null);
  const [reason, setReason] = useState("");
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [history, setHistory] = useState<FinancialEntryListItem | null>(null);
  const [audits, setAudits] = useState<FinancialEntryAuditRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const loadEntries = useCallback(async (signal?: AbortSignal) => {
    setLoadState("loading");
    try {
      const response = await fetch("/api/finance/entries?all=1", { cache: "no-store", signal });
      if (!response.ok) throw new Error("Não foi possível carregar os lançamentos.");
      const body = await response.json() as FinancialEntriesResponse;
      setEntries(body.data.financial_entries); setLoadState("ready");
    } catch { if (!signal?.aborted) setLoadState("error"); }
  }, []);
  useEffect(() => { const controller = new AbortController(); queueMicrotask(() => { if (!controller.signal.aborted) void loadEntries(controller.signal); }); return () => controller.abort(); }, [loadEntries]);
  useEffect(() => {
    if (!pendingSelection) return;
    const timer = window.setTimeout(() => { setEditing(null); setOpen(true); }, 0);
    return () => window.clearTimeout(timer);
  }, [pendingSelection]);

  const filtered = useMemo(() => entries.filter((row) => row.entry_type === entryType &&
    (Object.keys(filters) as Array<keyof typeof filters>).every((key) => normalize(key === "date" ? new Date(row.created_at).toLocaleDateString("pt-BR") : key === "amount" ? amount(row.amount) : columnValue(row, key)).includes(normalize(filters[key].trim())))
  ).sort((a, b) => {
    const compare = sortColumn === "amount" ? Number(a.amount) - Number(b.amount) : columnValue(a, sortColumn).localeCompare(columnValue(b, sortColumn), "pt-BR", { sensitivity: "base" });
    return direction === "asc" ? compare : -compare;
  }), [entries, entryType, filters, sortColumn, direction]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / 10));
  const activePage = Math.min(page, totalPages);
  const rows = filtered.slice((activePage - 1) * 10, activePage * 10);
  const label = entryType === "income" ? "receita" : "despesa";

  function closeForm() { setOpen(false); setEditing(null); onPendingSelectionCleared(); }
  async function deleteEntry() {
    if (!deleting) return;
    setDeletePending(true); setDeleteError(null);
    try {
      const response = await fetch(`/api/finance/entries/${deleting.id}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason: reason.trim() }) });
      const body = await response.json() as { message?: string };
      if (!response.ok) throw new Error(body.message ?? "Não foi possível excluir o lançamento.");
      setDeleting(null); setFeedback("Lançamento excluído.");
      await Promise.all([loadEntries(), Promise.resolve(onEntryMutation()), Promise.resolve(onPendingResolution())]);
    } catch (error) { setDeleteError(error instanceof Error ? error.message : "Não foi possível excluir o lançamento."); }
    finally { setDeletePending(false); }
  }
  async function openHistory(row: FinancialEntryListItem) {
    setHistory(row); setAudits([]); setHistoryError(null); setHistoryLoading(true);
    try {
      const response = await fetch(`/api/finance/entries/${row.id}/audits`, { cache: "no-store" });
      const body = await response.json() as FinancialEntryAuditsResponse & { message?: string };
      if (!response.ok) throw new Error(body.message ?? "Não foi possível carregar o histórico.");
      setAudits(body.data.audits);
    } catch (error) { setHistoryError(error instanceof Error ? error.message : "Não foi possível carregar o histórico."); }
    finally { setHistoryLoading(false); }
  }

  return <section id="lancamento-rapido" className="rounded-[var(--radius-surface)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5 sm:p-8">
    <div className="flex items-center justify-between gap-4"><h2 className="text-xl font-semibold">{entryType === "income" ? "Receitas" : "Despesas"}</h2><Button type="button" onClick={() => { onPendingSelectionCleared(); setEditing(null); setOpen(true); }}><Plus aria-hidden="true" />Novo</Button></div>
    {feedback && <p role="status" className="mt-4 text-sm text-[color:var(--color-accent)]">{feedback}</p>}
    <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-5">{([ ["date", "Data"], ["counterparty", "Contraparte"], ["category", "Classificação"], ["center", "Setor"], ["amount", "Valor"] ] as const).map(([key, text]) => <div key={key}><Label htmlFor={`${entryType}-${key}`}>{text}</Label><Input id={`${entryType}-${key}`} value={filters[key]} placeholder={`Filtrar por ${text.toLocaleLowerCase("pt-BR")}`} onChange={(event) => { setFilters((current) => ({ ...current, [key]: event.target.value })); setPage(1); }} /></div>)}</div>
    <DataGrid columns={columns} rows={rows} rowKey={(row) => row.id} sortColumn={sortColumn} sortDirection={direction} onSort={(column) => { if (column === sortColumn) setDirection((value) => value === "asc" ? "desc" : "asc"); else { setSortColumn(column); setDirection("asc"); } setPage(1); }} page={activePage} totalPages={totalPages} totalRows={filtered.length} onPageChange={setPage} emptyMessage={loadState === "loading" ? "Carregando lançamentos..." : loadState === "error" ? "Não foi possível carregar os lançamentos." : `Nenhuma ${label} corresponde aos filtros informados.`} renderCells={(row) => <>
      <TableCell>{new Date(row.created_at).toLocaleDateString("pt-BR")}</TableCell><TableCell className="font-semibold">{row.counterparty_name}</TableCell><TableCell>{row.financial_category_name ?? "—"}</TableCell><TableCell>{row.cost_center_name}</TableCell><TableCell className="tabular-nums">{amount(row.amount)}</TableCell><TableCell className="text-right"><RowActions label={`${label} de ${row.counterparty_name}`} onEdit={() => { onPendingSelectionCleared(); setEditing(row); setOpen(true); }} onDelete={() => { setReason(""); setDeleteError(null); setDeleting(row); }} onHistory={() => void openHistory(row)} /></TableCell>
    </>} />
    {loadState === "error" && <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={() => void loadEntries()}>Tentar novamente</Button>}
    <Dialog open={open} onOpenChange={(value) => { if (!value && !saving) closeForm(); }}><DialogContent showCloseButton closeDisabled={saving} className="max-h-[calc(100dvh-2rem)] max-w-3xl overflow-y-auto"><DialogHeader className="pr-12"><DialogTitle>{editing || pendingSelection ? `Editar ${label}` : `Nova ${label}`}</DialogTitle><DialogDescription className="sr-only">Informe os dados do lançamento financeiro.</DialogDescription></DialogHeader>
      {open && <TreasuryEntryForm entryType={entryType} modal initialEntry={editing} pendingSelection={pendingSelection} onPendingChange={setSaving} onEntryMutation={onEntryMutation} onPendingResolution={onPendingResolution} onPendingSelectionCleared={onPendingSelectionCleared} onSaved={() => { setFeedback("Lançamento salvo."); closeForm(); void loadEntries(); }} />}
    </DialogContent></Dialog>
    <DeleteConfirmation open={deleting !== null} onOpenChange={(value) => { if (!value) setDeleting(null); }} description={`Deseja realmente excluir a ${label} de ${deleting?.counterparty_name ?? ""}? O lançamento deixará de compor os totais e a exclusão ficará registrada.`} reason={reason} onReasonChange={setReason} onConfirm={() => void deleteEntry()} pending={deletePending} error={deleteError} />
    <FinancialEntryHistoryDialog open={history !== null} onOpenChange={(value) => { if (!value) setHistory(null); }} entry={history} audits={audits} isLoading={historyLoading} error={historyError} />
  </section>;
}
