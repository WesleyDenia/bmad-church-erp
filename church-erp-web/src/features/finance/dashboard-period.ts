export type DashboardPeriod = "daily" | "weekly" | "monthly" | "yearly" | "custom";
export type DashboardBucket = { start: Date; end: Date; label: string };

function dayStart(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function dashboardBuckets(period: DashboardPeriod, now: Date, customStart: string, customEnd: string): DashboardBucket[] {
  const today = dayStart(now);
  let start = new Date(today);
  let end = new Date(today);
  if (period === "weekly") start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  if (period === "monthly") start = new Date(today.getFullYear(), today.getMonth(), 1);
  if (period === "yearly") start = new Date(today.getFullYear(), 0, 1);
  if (period === "custom") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(customStart) || !/^\d{4}-\d{2}-\d{2}$/.test(customEnd)) return [];
    start = new Date(`${customStart}T00:00:00`);
    end = new Date(`${customEnd}T00:00:00`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return [];
  }
  if (period === "daily") {
    return Array.from({ length: 24 }, (_, hour) => {
      const from = new Date(today); from.setHours(hour);
      const until = new Date(today); until.setHours(hour + 1);
      return { start: from, end: new Date(until.getTime() - 1), label: `${String(hour).padStart(2, "0")}h` };
    });
  }
  if (period === "yearly") {
    return Array.from({ length: 12 }, (_, month) => ({
      start: new Date(today.getFullYear(), month, 1),
      end: new Date(new Date(today.getFullYear(), month + 1, 1).getTime() - 1),
      label: new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(new Date(today.getFullYear(), month, 1)),
    }));
  }
  if (period === "weekly") end.setDate(start.getDate() + 6);
  if (period === "monthly") end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  const totalDays = Math.round((Date.UTC(end.getFullYear(), end.getMonth(), end.getDate()) - Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())) / 86400000) + 1;
  const step = period === "custom" ? Math.max(1, Math.ceil(totalDays / 12)) : 1;
  const buckets: DashboardBucket[] = [];
  for (let offset = 0; offset < totalDays; offset += step) {
    const from = new Date(start); from.setDate(start.getDate() + offset);
    const until = new Date(start); until.setDate(start.getDate() + Math.min(offset + step, totalDays));
    buckets.push({ start: from, end: new Date(until.getTime() - 1), label: new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit" }).format(from) });
  }
  return buckets;
}
