<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePermission
{
    public function handle(Request $request, Closure $next, string $permission): Response
    {
        $user = $request->user();

        abort_unless($user && $user->active, 403);

        if ($request->routeIs('admin', 'owner') && strtolower($user->role) === 'cashier') {
            abort(403);
        }

        if ($user->role === 'owner' || $user->roleRecord?->name === 'Admin') {
            return $next($request);
        }

        $requiredPermissions = explode('|', $permission);
        abort_unless(array_intersect($requiredPermissions, $user->permissionCodes()) !== [], 403);

        return $next($request);
    }
}
