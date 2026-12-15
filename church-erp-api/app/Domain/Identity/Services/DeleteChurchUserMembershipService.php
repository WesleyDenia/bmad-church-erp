<?php

namespace App\Domain\Identity\Services;

use App\Domain\Identity\Models\ChurchUser;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class DeleteChurchUserMembershipService
{
    public function delete(ChurchUser $membership, int $actorId): void
    {
        DB::transaction(function () use ($membership, $actorId): void {
            $membership = ChurchUser::query()->where('church_id', $membership->church_id)->lockForUpdate()->findOrFail($membership->id);
            if ($membership->role === 'administrator' || $membership->user_id === $actorId) {
                throw ValidationException::withMessages(['membership' => 'Este acesso nao pode ser excluido.']);
            }
            Log::info('church_user_membership_deleted', ['actor_user_id' => $actorId, 'church_id' => $membership->church_id, 'target_membership_id' => $membership->id, 'target_user_id' => $membership->user_id]);
            $membership->delete();
        });
    }
}
