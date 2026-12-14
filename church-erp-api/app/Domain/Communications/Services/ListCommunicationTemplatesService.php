<?php

namespace App\Domain\Communications\Services;

use App\Domain\Communications\Models\CommunicationTemplate;
use Illuminate\Database\Eloquent\Collection;

class ListCommunicationTemplatesService
{
    /**
     * @return Collection<int, CommunicationTemplate>
     */
    public function list(int $churchId): Collection
    {
        $templates = CommunicationTemplate::query()
            ->select([
                'church_id',
                'template_key',
                'name',
                'short_description',
                'category',
                'suggested_channel',
                'status',
                'sort_order',
            ])
            ->activeBaseOrTenant($churchId)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->orderBy('template_key')
            ->orderByRaw('CASE WHEN church_id IS NULL THEN 0 ELSE 1 END')
            ->get();

        $baseKeys = CommunicationTemplate::query()->whereNull('church_id')
            ->whereIn('template_key', $templates->pluck('template_key'))->pluck('template_key')->all();

        return $templates
            ->groupBy('template_key')
            ->map(function (Collection $group) use ($churchId): CommunicationTemplate {
                return $group->firstWhere('church_id', $churchId) ?? $group->first();
            })
            ->filter()
            ->sortBy([
                ['sort_order', 'asc'],
                ['name', 'asc'],
                ['template_key', 'asc'],
            ])
            ->values()
            ->each(function (CommunicationTemplate $template) use ($baseKeys): void {
                $template->setAttribute('can_edit', ! in_array($template->template_key, $baseKeys, true));
            });
    }
}
