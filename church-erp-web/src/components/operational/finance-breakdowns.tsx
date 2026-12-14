"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { expenseBreakdowns } from "@/features/finance/expense-breakdown";
import type { DashboardBucket } from "@/features/finance/dashboard-period";
import type { ClosingSummaryDetails, FinancialClosingSummaryResponse } from "@/features/finance/closing-summary";

const colors = ["#0e766e", "#397db3", "#8064a2", "#c0773d", "#699b77", "#aa6c7d", "#75858d"];
const formatAmount = (value: number) => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);

function BreakdownCard({ title, children }: { title: string; children: React.ReactNode }) {
  return <Card className="min-w-0 p-4"><h2 className="text-base font-semibold">{title}</h2><p className="mt-1 text-sm text-[color:var(--color-muted)]">Despesas no período selecionado</p>{children}</Card>;
}

function ChartState({ state, retry }: { state: "loading" | "error" | "invalid" | "empty"; retry: () => void }) {
  const messages = { loading: "Carregando despesas...", error: "Não foi possível carregar o detalhamento das despesas.", invalid: "Selecione um período válido para ver as despesas.", empty: "Não há despesas registradas neste período." };
  return <div className="mt-4 text-sm text-[color:var(--color-muted)]" role={state === "error" ? "alert" : "status"}><p>{messages[state]}</p>{state === "error" && <Button type="button" size="sm" variant="secondary" className="mt-3" onClick={retry}>Tentar novamente</Button>}</div>;
}

export function FinanceBreakdowns({ buckets, revision }: { buckets: DashboardBucket[]; revision: number }) {
  const [details, setDetails] = useState<ClosingSummaryDetails | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!buckets.length) return;
    const controller = new AbortController();
    async function load() {
      setState("loading");
      try {
        const params = new URLSearchParams({ period_start: buckets[0].start.toISOString(), period_end: buckets[buckets.length - 1].end.toISOString(), include_details: "true" });
        const response = await fetch(`/api/finance/closing-summary?${params}`, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("Detalhamento indisponível");
        const summary = ((await response.json()) as FinancialClosingSummaryResponse).data.closing_summary;
        if (!summary.details || summary.state === "consistency_error") throw new Error("Detalhamento indisponível");
        setDetails(summary.details);
        setState("ready");
      } catch {
        if (!controller.signal.aborted) setState("error");
      }
    }
    void load();
    return () => controller.abort();
  }, [buckets, revision, retry]);

  const { sectors, categories } = expenseBreakdowns(details);
  const chartState = !buckets.length ? "invalid" : state === "ready" ? null : state;
  const retryLoad = () => setRetry((value) => value + 1);
  const sectorTotal = sectors.reduce((total, row) => total + row.value, 0);

  return <>
    <BreakdownCard title="Despesas por setor">
      {chartState || sectors.length === 0 ? <ChartState state={chartState ?? "empty"} retry={retryLoad} /> : <>
        <div className="h-44" aria-hidden="true"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={sectors} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="85%" paddingAngle={1}>{sectors.map((row, index) => <Cell key={row.name} fill={colors[index % colors.length]} />)}</Pie><Tooltip formatter={(value) => formatAmount(Number(value))} /></PieChart></ResponsiveContainer></div>
        <ul className="space-y-1 text-sm">{sectors.map((row, index) => <li key={row.name} className="flex items-start gap-2"><span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: colors[index % colors.length] }} /><span className="min-w-0 flex-1 break-words">{row.name}</span><span className="tabular-nums text-[color:var(--color-muted)]">{(row.value / sectorTotal * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</span></li>)}</ul>
      </>}
    </BreakdownCard>
    <BreakdownCard title="Despesas por classificação">
      {chartState || categories.length === 0 ? <ChartState state={chartState ?? "empty"} retry={retryLoad} /> : <>
        <div className="mt-3 w-full" style={{ height: Math.max(176, categories.length * 38) }} aria-hidden="true"><ResponsiveContainer width="100%" height="100%"><BarChart data={categories} layout="vertical" margin={{ top: 0, right: 12, bottom: 0, left: 0 }}><XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(value: number) => new Intl.NumberFormat("pt-BR", { notation: "compact" }).format(value)} /><YAxis type="category" dataKey="name" width={105} tick={{ fontSize: 11 }} tickFormatter={(value: string) => value.length > 16 ? `${value.slice(0, 15)}…` : value} /><Tooltip formatter={(value) => formatAmount(Number(value))} /><Bar dataKey="value" name="Despesas" fill="#0e766e" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer></div>
        <ul className="mt-2 space-y-1 text-sm">{categories.map((row) => <li key={row.name} className="flex justify-between gap-3"><span className="min-w-0 break-words">{row.name}</span><span className="shrink-0 tabular-nums text-[color:var(--color-muted)]">{formatAmount(row.value)}</span></li>)}</ul>
      </>}
    </BreakdownCard>
  </>;
}
