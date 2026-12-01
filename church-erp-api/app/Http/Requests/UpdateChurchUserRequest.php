<?php

namespace App\Http\Requests;

use App\Domain\Identity\Models\ChurchUser;
use App\Domain\Identity\Services\CreateChurchUserService;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class UpdateChurchUserRequest extends FormRequest
{
    /**
     * @var list<string>
     */
    private const ALLOWED_FIELDS = [
        'name',
        'email',
        'password',
        'password_confirmation',
        'role',
        'status',
    ];

    public function authorize(): bool
    {
        $user = $this->user();

        if ($user === null) {
            throw new HttpResponseException(response()->json([
                'message' => 'Sessao invalida. Entre novamente.',
            ], 401));
        }

        return Gate::forUser($user)->allows('viewAny', ChurchUser::class);
    }

    /**
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'required', 'string', 'max:160'],
            'email' => ['sometimes', 'required', 'email', 'max:255'],
            'password' => ['sometimes', 'required', 'string', 'min:8', 'confirmed'],
            'role' => ['sometimes', 'required', 'string', Rule::in(CreateChurchUserService::ALLOWED_ROLES)],
            'status' => ['sometimes', 'required', 'string', Rule::in(['active', 'inactive'])],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Informe o nome da pessoa usuaria.',
            'name.max' => 'Use um nome com ate 160 caracteres.',
            'email.required' => 'Informe o email da pessoa usuaria.',
            'email.email' => 'Informe um email valido.',
            'password.required' => 'Informe uma senha.',
            'password.min' => 'Use uma senha com pelo menos 8 caracteres.',
            'password.confirmed' => 'A confirmacao da senha precisa ser igual a senha.',
            'role.required' => 'Selecione um perfil basico valido.',
            'role.in' => 'Selecione um perfil basico valido.',
            'status.required' => 'Selecione um status valido.',
            'status.in' => 'Selecione um status valido.',
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $fields = array_keys($this->all());
                $extraFields = array_values(array_diff($fields, self::ALLOWED_FIELDS));

                if ($extraFields !== []) {
                    $validator->errors()->add('payload', 'Envie apenas dados de usuario e acesso para atualizar.');
                }

                if ($fields === []) {
                    $validator->errors()->add('payload', 'Informe pelo menos um dado para atualizar.');
                }
            },
        ];
    }

    /**
     * @return array{name?: string, email?: string, password?: string, role?: string, status?: string}
     */
    public function updatePayload(): array
    {
        $payload = [];

        if ($this->has('name')) {
            $payload['name'] = trim((string) $this->string('name'));
        }

        if ($this->has('email')) {
            $payload['email'] = trim(mb_strtolower((string) $this->string('email')));
        }

        if ($this->has('password')) {
            $payload['password'] = (string) $this->input('password');
        }

        if ($this->has('role')) {
            $payload['role'] = (string) $this->string('role');
        }

        if ($this->has('status')) {
            $payload['status'] = (string) $this->string('status');
        }

        return $payload;
    }

    protected function failedAuthorization(): void
    {
        throw new HttpResponseException(response()->json([
            'message' => 'Acesso negado para esta area.',
        ], 403));
    }

    protected function failedValidation(Validator $validator): void
    {
        $message = $validator->errors()->has('payload')
            ? $validator->errors()->first('payload')
            : 'Revise os campos obrigatorios e tente novamente.';

        throw new HttpResponseException(response()->json([
            'message' => $message,
            'errors' => $validator->errors(),
        ], 422));
    }
}
