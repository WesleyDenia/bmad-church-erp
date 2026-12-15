<?php

namespace App\Http\Controllers\Api\V1;

use App\Domain\Identity\Models\ChurchUser;
use App\Domain\Identity\Services\DeleteChurchUserMembershipService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class DeleteChurchUserController
{
    public function __invoke(Request $request, DeleteChurchUserMembershipService $service, string $churchUser): JsonResponse
    {
        $user = $request->user();
        abort_if($user === null, 401);
        Gate::forUser($user)->authorize('viewAny', ChurchUser::class);
        $session = $request->attributes->get('authenticated_session');
        $churchId = is_array($session) ? ($session['membership']->church_id ?? null) : null;
        abort_unless(is_int($churchId), 401);
        $membership = ChurchUser::query()->where('church_id', $churchId)->findOrFail((int) $churchUser);
        Gate::forUser($user)->authorize('delete', $membership);
        $service->delete($membership, (int) $user->id);

        return response()->json(['message' => 'Acesso do usuario excluido desta igreja.']);
    }
}
