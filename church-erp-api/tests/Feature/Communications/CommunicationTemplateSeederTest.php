<?php

namespace Tests\Feature\Communications;

use App\Domain\Communications\Models\CommunicationTemplate;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CommunicationTemplateSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_database_seeder_provisions_base_communication_templates(): void
    {
        $this->seed(DatabaseSeeder::class);

        self::assertSame(4, CommunicationTemplate::query()->whereNull('church_id')->count());
        self::assertSame(
            [
                'visitante_primeiro_contato',
                'atualizacao_cadastro',
                'aviso_semanal',
                'lembrete_evento',
            ],
            CommunicationTemplate::query()
                ->whereNull('church_id')
                ->orderBy('sort_order')
                ->pluck('template_key')
                ->all(),
        );
    }
}
