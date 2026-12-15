"use client";

import { useEffect, useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { FinanceBreakdowns } from "@/components/operational/finance-breakdowns";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { dashboardBuckets, type DashboardPeriod } from "@/features/finance/dashboard-period";
import type { FinancialClosingSummaryResponse } from "@/features/finance/closing-summary";

const series = [
  { key: "income", label: "Receitas", color: "var(--color-chart-income)" },
  { key: "expense", label: "Despesas", color: "var(--color-chart-expense)" },
  { key: "balance", label: "Caixa (saldo)", color: "var(--color-chart-balance)" },
] as const;
type Point = { label: string; income: number; expense: number; balance: number };
const money = (value: number) => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);

export function FinanceDashboard({ revision, pending }: { revision: number; pending: React.ReactNode }) {
  const [period, setPeriod] = useState<DashboardPeriod>("monthly");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [visible, setVisible] = useState({ income: true, expense: true, balance: true });
  const [points, setPoints] = useState<Point[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [retry, setRetry] = useState(0);
  const buckets = useMemo(() => dashboardBuckets(period, new Date(), customStart, customEnd), [period, customStart, customEnd]);

  useEffect(() => {
    if (buckets.length === 0) return;
    const controller = new AbortController();
    async function load() {
      setState("loading");
      try {
        const summaries = await Promise.all(buckets.map(async (bucket) => {
          const params = new URLSearchParams({ period_start: bucket.start.toISOString(), period_end: bucket.end.toISOString() });
          const response = await fetch(`/api/finance/closing-summary?${params}`, { signal: controller.signal, cache: "no-store" });
          if (!response.ok) throw new Error("Não foi possível carregar os dados financeiros.");
          return ((await response.json()) as FinancialClosingSummaryResponse).data.closing_summary;
        }));
        let balance = 0;
        setPoints(summaries.map((summary, index) => {
          const income = Math.round(Number(summary.total_income) * 100);
          const expense = Math.round(Number(summary.total_expense) * 100);
          balance += income - expense;
          return { label: buckets[index].label, income: income / 100, expense: expense / 100, balance: balance / 100 };
        }));
        setState("ready");
      } catch {
        if (!controller.signal.aborted) setState("error");
      }
    }
    void load();
    return () => controller.abort();
  }, [buckets, retry, revision]);

  const totals = { income: points.reduce((sum, point) => sum + Math.round(point.income * 100), 0) / 100, expense: points.reduce((sum, point) => sum + Math.round(point.expense * 100), 0) / 100, balance: points.at(-1)?.balance ?? 0 };
  const invalid = buckets.length === 0;
  return (
    <>
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-4 p-5 sm:p-6">
        <div><h2 className="text-xl font-semibold">Visão financeira</h2><p className="mt-1 text-sm text-[color:var(--color-muted)]">Acompanhe as movimentações registradas no período.</p></div>
        <div className="w-full sm:w-48"><Label htmlFor="finance-period">Período</Label><Select id="finance-period" value={period} onChange={(event) => setPeriod(event.target.value as DashboardPeriod)}><option value="daily">Diário</option><option value="weekly">Semanal</option><option value="monthly">Mensal</option><option value="yearly">Anual</option><option value="custom">Personalizado</option></Select></div>
        {period === "custom" && <div className="flex w-full flex-wrap gap-4"><div><Label htmlFor="finance-start">Data inicial</Label><Input id="finance-start" type="date" value={customStart} onChange={(event) => setCustomStart(event.target.value)} /></div><div><Label htmlFor="finance-end">Data final</Label><Input id="finance-end" type="date" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} /></div></div>}
      </div>
      {invalid ? <p className="border-t border-[color:var(--color-border)] p-6 text-sm">Informe um período válido, com a data inicial anterior ou igual à final.</p> : state === "error" ? <div role="alert" className="border-t border-[color:var(--color-border)] p-6"><p>Não foi possível carregar os dados financeiros.</p><Button className="mt-3" variant="secondary" onClick={() => setRetry((value) => value + 1)}>Tentar novamente</Button></div> : state === "loading" ? <p role="status" className="border-t border-[color:var(--color-border)] p-6">Carregando dados financeiros...</p> : <>
        <div className="grid border-y border-[color:var(--color-border)] sm:grid-cols-3">{series.map((item) => <div key={item.key} className="border-b border-[color:var(--color-border)] p-[10px] last:border-0 sm:border-b-0 sm:border-r sm:last:border-r-0"><p className="text-sm text-[color:var(--color-muted)]">{item.label}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{money(totals[item.key])}</p><p className="mt-1 text-sm text-[color:var(--color-muted)]">{item.key === "balance" ? "Acumulado no período" : "Total no período"}</p></div>)}</div>
        <div className="p-5 sm:p-6"><h3 className="font-semibold">Evolução financeira</h3><p className="mt-1 text-sm text-[color:var(--color-muted)]">Receitas e despesas por intervalo; saldo acumulado no período. Base: data de registro.</p>
          <div className="mt-3 h-48 w-full" aria-label="Gráfico de evolução financeira"><ResponsiveContainer width="100%" height="100%"><LineChart data={points} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}><CartesianGrid stroke="var(--color-border)" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 12, fill: "var(--color-muted)" }} minTickGap={20} /><YAxis tickFormatter={(value: number) => new Intl.NumberFormat("pt-BR", { notation: "compact" }).format(value)} tick={{ fontSize: 12, fill: "var(--color-muted)" }} width={55} /><Tooltip contentStyle={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-foreground)" }} labelStyle={{ color: "var(--color-foreground)" }} formatter={(value) => money(Number(value))} /><Line type="monotone" dataKey="income" name="Receitas" stroke={series[0].color} strokeWidth={2} dot={false} hide={!visible.income} /><Line type="monotone" dataKey="expense" name="Despesas" stroke={series[1].color} strokeWidth={2} dot={false} hide={!visible.expense} /><Line type="monotone" dataKey="balance" name="Caixa (saldo)" stroke={series[2].color} strokeWidth={2} dot={false} hide={!visible.balance} /></LineChart></ResponsiveContainer></div>
          <div className="mt-2 flex flex-wrap justify-center gap-2" aria-label="Linhas do gráfico">{series.map((item) => <Button key={item.key} type="button" size="sm" variant="ghost" aria-pressed={visible[item.key]} onClick={() => setVisible((current) => ({ ...current, [item.key]: !current[item.key] }))} className={!visible[item.key] ? "opacity-50" : ""}><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />{item.label} <span className="sr-only">{visible[item.key] ? "visível" : "oculta"}</span></Button>)}</div>
        </div>
      </>}
    </Card>
    <section aria-label="Detalhamento financeiro e pendências" className="mt-4 grid gap-4 lg:grid-cols-2 lg:grid-rows-[14rem_14rem]">
      {pending}
      <FinanceBreakdowns buckets={buckets} revision={revision} />
    </section>
    </>
  );
}
