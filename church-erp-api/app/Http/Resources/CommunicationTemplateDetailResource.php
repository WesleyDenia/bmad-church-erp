<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CommunicationTemplateDetailResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            ...((new CommunicationTemplateResource($this->resource))->toArray($request)),
            'body_template' => (string) $this->resource->body_template,
        ];
    }
}
