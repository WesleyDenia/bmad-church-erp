<?php

namespace App\Http\Requests;

use App\Domain\Finance\Models\FinancialEntry;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class DeleteFinancialEntryRequest extends FormRequest
{
    public function authorize(): bool
    {
        $entry = $this->entry();
        abort_if($entry === null, 404, 'Lancamento nao encontrado.');

        return $this->user() !== null && Gate::forUser($this->user())->allows('delete', $entry);
    }

    public function rules(): array
    {
        return ['reason' => ['required', 'string', 'max:255', 'regex:/\S/']];
    }

    public function entry(): ?FinancialEntry
    {
        return FinancialEntry::query()->withoutGlobalScope('authenticated_church')->find($this->route('entry'));
    }
}
