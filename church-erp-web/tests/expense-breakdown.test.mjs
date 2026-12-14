import test from 'node:test';
import assert from 'node:assert/strict';
import { expenseBreakdowns } from '../src/features/finance/expense-breakdown.ts';

test('expense breakdown uses expense totals, excludes income and sorts descending', () => {
  const details = {
    by_cost_center: [
      { cost_center_name: 'Ministério', total_income: '500.00', total_expense: '10.00' },
      { cost_center_name: 'Administração', total_income: '0.00', total_expense: '25.00' },
      { cost_center_name: 'Sem despesa', total_income: '100.00', total_expense: '0.00' },
    ],
    by_subtype: [
      { financial_category_name: 'Doação', financial_category_kind: 'income', total_expense: '0.00' },
      { financial_category_name: 'Material', financial_category_kind: 'expense', total_expense: '10.00' },
      { financial_category_name: 'Serviços', financial_category_kind: 'expense', total_expense: '25.00' },
    ],
  };
  assert.deepEqual(expenseBreakdowns(details), {
    sectors: [{ name: 'Administração', value: 25 }, { name: 'Ministério', value: 10 }],
    categories: [{ name: 'Serviços', value: 25 }, { name: 'Material', value: 10 }],
  });
  assert.deepEqual(expenseBreakdowns(null), { sectors: [], categories: [] });
});
