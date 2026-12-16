<?php

namespace App\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Inertia\Response;
use App\Models\Shift;
use App\Services\ShiftService;

class ProfileController extends Controller
{
    public function show(Request $request, ShiftService $shiftService): Response
    {
        $user = $request->user()->loadMissing(['shop', 'roleRecord']);
        $permissions = $user->permissionCodes();
        $isAdmin = $user->role === 'owner' || $user->roleRecord?->name === 'Admin';
        $isCashier = strtolower((string) $user->role) === 'cashier' || strtolower((string) $user->roleRecord?->name) === 'cashier';
        $adminPermissions = ['dashboard.view', 'products.view', 'reports.view', 'staff.manage', 'settings.manage', 'discount.approve', 'sales.view_all', 'sales.void', 'sales.refund', 'suppliers.manage', 'activity.view', 'roles.manage', 'stock.view'];
        $currentShift = Shift::query()->where('cashier_id', $user->id)->whereNull('closed_at')->first();
        $lastShift = $currentShift ?: Shift::query()->where('cashier_id', $user->id)->latest('opened_at')->first();
        $shiftDetails = $currentShift
            ? 'Opening KES ' . number_format((float) $currentShift->opening_cash, 2) . ' · Expected KES ' . number_format((float) ($currentShift->expected_cash ?? $shiftService->expectedCash($currentShift)), 2)
            : ($lastShift
                ? 'Last shift: opened KES ' . number_format((float) $lastShift->opening_cash, 2) . ' · closed ' . ($lastShift->counted_cash === null ? '—' : 'KES ' . number_format((float) $lastShift->counted_cash, 2))
                : 'No shift recorded');

        return inertia('profile/ProfilePage', [
            'profile' => [
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'role' => $user->roleRecord?->name ?? ucfirst((string) $user->role),
                'shop' => $user->shop?->name,
                'shiftOpen' => (bool) $currentShift,
                'shiftDetails' => $shiftDetails,
                'canSell' => $isAdmin || in_array('sale.sell', $permissions, true),
                'canOpenAdmin' => ! $isCashier && ($isAdmin || count(array_intersect($adminPermissions, $permissions)) > 0),
            ],
        ]);
    }

    public function updatePassword(Request $request): RedirectResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:1', 'max:4', 'confirmed'],
        ]);

        $currentMatches = Hash::check($data['current_password'], $user->password)
            || ($user->pin && Hash::check($data['current_password'], $user->pin));

        if (! $currentMatches) {
            return back()->withErrors(['current_password' => 'The current password or PIN is incorrect.']);
        }

        $user->password = $data['password'];
        $user->pin = null;

        $user->save();

        return back()->with('success', 'Password changed successfully.');
    }
}
