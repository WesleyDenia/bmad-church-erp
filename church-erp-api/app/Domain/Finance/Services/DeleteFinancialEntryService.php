<?php

namespace App\Domain\Finance\Services;

use App\Domain\Finance\Models\FinancialEntry;
use App\Domain\Finance\Models\FinancialEntryAudit;
use Illuminate\Support\Facades\DB;

class DeleteFinancialEntryService
{
    public function delete(FinancialEntry $entry, int $userId, string $reason, ?string $ipAddress): void
    {
        DB::transaction(function () use ($entry, $userId, $reason, $ipAddress): void {
            $entry = FinancialEntry::query()->withoutGlobalScope('authenticated_church')->lockForUpdate()->findOrFail($entry->id);
            $snapshot = $entry->only(['entry_type', 'amount', 'financial_category_id', 'counterparty_id', 'counterparty_name', 'cost_center_name']);
            FinancialEntryAudit::query()->create([
                'financial_entry_id' => $entry->id,
                'church_id' => $entry->church_id,
                'user_id' => $userId,
                'old_values' => $snapshot,
                'new_values' => [...$snapshot, 'deleted' => true],
                'reason' => $reason,
                'ip_address' => $ipAddress,
            ]);
            $entry->delete();
        });
    }
}
