<?php

namespace App\Domain\Communications\Services;

use App\Domain\Communications\Models\CommunicationTemplate;
use Illuminate\Support\Str;

class ManageCommunicationTemplatesService
{
    public function find(int $churchId, string $key): CommunicationTemplate
    {
        return CommunicationTemplate::query()->activeBaseOrTenant($churchId)
            ->where('template_key', $key)
            ->orderByRaw('CASE WHEN church_id IS NULL THEN 1 ELSE 0 END')
            ->firstOrFail();
    }

    public function create(int $churchId, array $data): CommunicationTemplate
    {
        return CommunicationTemplate::query()->create([
            ...$data,
            'church_id' => $churchId,
            'template_key' => 'custom_'.str_replace('-', '', (string) Str::uuid()),
            'suggested_channel' => 'external_handoff',
            'status' => 'active',
            'sort_order' => 100,
        ]);
    }

    public function update(int $churchId, string $key, array $data): CommunicationTemplate
    {
        $existing = $this->find($churchId, $key);
        abort_if(! $existing->canBeEdited(), 403, 'Modelos pre-definidos nao podem ser editados.');

        return CommunicationTemplate::query()->updateOrCreate(
            ['church_id' => $churchId, 'template_key' => $key],
            [...$data, 'suggested_channel' => $existing->suggested_channel, 'status' => 'active', 'sort_order' => $existing->sort_order],
        );
    }
}
