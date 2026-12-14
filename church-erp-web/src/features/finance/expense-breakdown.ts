import type { ClosingSummaryDetails } from "@/features/finance/closing-summary";

export type ExpenseBreakdownItem = { name: string; value: number };

export function expenseBreakdowns(details: ClosingSummaryDetails | null): { sectors: ExpenseBreakdownItem[]; categories: ExpenseBreakdownItem[] } {
  const positiveDescending = (items: ExpenseBreakdownItem[]) => items.filter((item) => item.value > 0).sort((a, b) => b.value - a.value);
  return {
    sectors: positiveDescending((details?.by_cost_center ?? []).map((row) => ({ name: row.cost_center_name, value: Number(row.total_expense) }))),
    categories: positiveDescending((details?.by_subtype ?? []).filter((row) => row.financial_category_kind === "expense").map((row) => ({ name: row.financial_category_name, value: Number(row.total_expense) }))),
  };
}
