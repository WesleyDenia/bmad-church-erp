<?php

namespace App\Http\Controllers\Api\V1;

use App\Domain\Finance\Services\DeleteFinancialEntryService;
use App\Http\Requests\DeleteFinancialEntryRequest;
use Illuminate\Http\JsonResponse;

class DeleteFinancialEntryController
{
    public function __invoke(DeleteFinancialEntryRequest $request, DeleteFinancialEntryService $service): JsonResponse
    {
        $entry = $request->entry();
        abort_if($entry === null, 404);
        $service->delete($entry, (int) $request->user()->id, trim((string) $request->input('reason')), $request->ip());

        return response()->json(['message' => 'Lancamento excluido com sucesso.']);
    }
}
