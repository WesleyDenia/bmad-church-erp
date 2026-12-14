<?php

namespace Database\Seeders;

use App\Domain\Communications\Services\ProvisionBaseCommunicationTemplatesService;
use Illuminate\Database\Seeder;

class CommunicationTemplateSeeder extends Seeder
{
    public function run(): void
    {
        app(ProvisionBaseCommunicationTemplatesService::class)->provision();
    }
}
