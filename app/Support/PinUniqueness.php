<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Facades\Hash;

class PinUniqueness
{
    public static function isAvailable(string $pin, ?int $exceptUserId = null): bool
    {
        $users = User::query()
            ->select(['id', 'pin'])
            ->whereNotNull('pin')
            ->when($exceptUserId !== null, fn ($query) => $query->where('id', '!=', $exceptUserId))
            ->cursor();

        foreach ($users as $user) {
            if (Hash::check($pin, $user->pin)) {
                return false;
            }
        }

        return true;
    }
}
