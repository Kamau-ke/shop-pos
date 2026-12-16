<?php

namespace App\Http\Controllers;

use App\Models\Notification;
use App\Models\Shift;
use App\Services\NotificationService;
use App\Services\ShiftService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $request, NotificationService $notificationService, ShiftService $shiftService)
    {
        $user = $request->user()->loadMissing(['shop', 'roleRecord']);
        $notificationService->checkExpiringSoon(30, $user->shop_id);
        $notifications = Notification::query()
            ->where(fn ($q) => $q->whereHas('product', fn ($p) => $p->where('shop_id', $user->shop_id))->orWhereNull('product_id'))
            ->latest()->paginate(50);

        if ($request->expectsJson()) return response()->json(['notifications' => $notifications]);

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

        return inertia('admin/NotificationsPage', [
            'notifications' => $notifications,
            'layout' => [
                'shopName' => $user->shop?->name ?? 'Your shop',
                'canOpenAdmin' => ! $isCashier && ($isAdmin || count(array_intersect($adminPermissions, $permissions)) > 0),
                'shiftOpen' => (bool) $currentShift,
                'shiftDetails' => $shiftDetails,
            ],
        ]);
    }

    public function markRead(Request $request, Notification $notification, NotificationService $notifications): RedirectResponse|JsonResponse
    {
        abort_unless($notification->product?->shop_id === $request->user()->shop_id || $notification->product_id === null, 404);
        $notification = $notifications->markRead($notification);

        return $request->expectsJson() ? response()->json(['notification' => $notification]) : back();
    }
}
