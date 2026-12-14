<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\Validator;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Validation\Rule;

class SaveCommunicationTemplateRequest extends ListCommunicationTemplatesRequest
{
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'short_description' => ['required', 'string', 'max:240'],
            'body_template' => ['required', 'string', 'max:4000'],
            'category' => ['required', 'string', Rule::in(['visitor_follow_up', 'member_update', 'weekly_notice', 'event_reminder', 'other'])],
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator): void {
            if (! $this->isJson() || $this->query->count() > 0) {
                $validator->errors()->add('payload', 'Envie somente os campos permitidos em JSON.');
            }
            foreach (array_keys($this->json()->all()) as $key) {
                if (! in_array($key, ['name', 'short_description', 'body_template', 'category'], true)) {
                    $validator->errors()->add($key, 'Este campo nao e permitido.');
                }
            }
        }];
    }

    protected function failedValidation(Validator $validator): void
    {
        throw new HttpResponseException(response()->json([
            'message' => 'Revise os dados do modelo.',
            'errors' => $validator->errors(),
        ], 422));
    }
}
