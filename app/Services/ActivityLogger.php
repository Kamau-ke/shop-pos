<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

class ActivityLogger
{
    public function log(?User $user, string $action, ?Model $subject = null, ?array $before = null, ?array $after = null): ActivityLog
    {
        return ActivityLog::create([
            'user_id' => $user?->id,
            'role_name' => $user?->roleRecord?->name ?? $user?->role,
            'action' => $action,
            'subject_type' => $subject?->getMorphClass(),
            'subject_id' => $subject?->getKey(),
            'before' => $before,
            'after' => $after,
            'created_at' => now(),
        ]);
    }
}
