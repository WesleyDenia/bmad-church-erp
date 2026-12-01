<?php

namespace App\Domain\Identity\Services;

use App\Domain\Identity\Models\ChurchUser;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class UpdateChurchUserMembershipService
{
    /**
     * @param  array{name?: string, email?: string, password?: string, role?: string, status?: string}  $payload
     */
    public function update(ChurchUser $membership, int $actorUserId, int $churchId, array $payload): ChurchUser
    {
        if ($membership->role === 'administrator') {
            throw ValidationException::withMessages([
                'membership' => ['Memberships administrativos sao somente leitura nesta area.'],
            ]);
        }

        /** @var User $targetUser */
        $targetUser = $membership->user;
        $this->ensureEmailIsAvailable($targetUser, $payload['email'] ?? null);
        $changes = $this->diff($membership, $targetUser, $payload);

        DB::transaction(function () use ($membership, $targetUser, $payload): void {
            $userPayload = array_filter([
                'name' => $payload['name'] ?? null,
                'email' => $payload['email'] ?? null,
                'password' => $payload['password'] ?? null,
            ], static fn (?string $value): bool => $value !== null);
            $membershipPayload = array_filter([
                'role' => $payload['role'] ?? null,
                'status' => $payload['status'] ?? null,
            ], static fn (?string $value): bool => $value !== null);

            if ($userPayload !== []) {
                $targetUser->fill($userPayload);
                $targetUser->save();
            }

            if ($membershipPayload !== []) {
                $membership->fill($membershipPayload);
                $membership->save();
            }
        });

        if ($changes !== []) {
            Log::info('church_user_membership_updated', [
                'actor_user_id' => $actorUserId,
                'target_membership_id' => $membership->id,
                'target_user_id' => $membership->user_id,
                'church_id' => $churchId,
                'changes' => $changes,
            ]);
        }

        $membership->load('user');

        return $membership;
    }

    /**
     * @param  array{name?: string, email?: string, password?: string, role?: string, status?: string}  $payload
     * @return array<string, array{from: string, to: string}>
     */
    private function diff(ChurchUser $membership, User $user, array $payload): array
    {
        $changes = [];

        foreach (['name', 'email'] as $field) {
            if (! array_key_exists($field, $payload)) {
                continue;
            }

            $from = (string) $user->{$field};
            $to = (string) $payload[$field];

            if ($from === $to) {
                continue;
            }

            $changes[$field] = [
                'from' => $from,
                'to' => $to,
            ];
        }

        foreach (['role', 'status'] as $field) {
            if (! array_key_exists($field, $payload)) {
                continue;
            }

            $from = (string) $membership->{$field};
            $to = (string) $payload[$field];

            if ($from === $to) {
                continue;
            }

            $changes[$field] = [
                'from' => $from,
                'to' => $to,
            ];
        }

        return $changes;
    }

    private function ensureEmailIsAvailable(User $targetUser, ?string $email): void
    {
        if ($email === null || $email === $targetUser->email) {
            return;
        }

        $emailAlreadyInUse = User::query()
            ->where('email', $email)
            ->whereKeyNot($targetUser->id)
            ->exists();

        if ($emailAlreadyInUse) {
            throw ValidationException::withMessages([
                'email' => ['Este email ja pertence a outro usuario.'],
            ]);
        }
    }
}
