<?php

namespace App\Http\Controllers\Api\V1;

use App\Domain\Communications\Services\ManageCommunicationTemplatesService;
use App\Http\Requests\ListCommunicationTemplatesRequest;
use App\Http\Requests\SaveCommunicationTemplateRequest;
use App\Http\Resources\CommunicationTemplateDetailResource;
use Illuminate\Http\JsonResponse;

class ManageCommunicationTemplatesController
{
    public function show(ListCommunicationTemplatesRequest $request, string $key, ManageCommunicationTemplatesService $service): CommunicationTemplateDetailResource
    {
        return new CommunicationTemplateDetailResource($service->find($request->churchId(), $key));
    }

    public function store(SaveCommunicationTemplateRequest $request, ManageCommunicationTemplatesService $service): JsonResponse
    {
        return (new CommunicationTemplateDetailResource($service->create($request->churchId(), $request->validated())))
            ->response()->setStatusCode(201);
    }

    public function update(SaveCommunicationTemplateRequest $request, string $key, ManageCommunicationTemplatesService $service): JsonResponse
    {
        return (new CommunicationTemplateDetailResource($service->update($request->churchId(), $key, $request->validated())))->response()->setStatusCode(200);
    }
}
