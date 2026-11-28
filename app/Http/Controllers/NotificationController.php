<?php

namespace App\Http\Controllers;

use App\Models\Notification;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $request, NotificationService $notificationService)
    {
        $notificationService->checkExpiringSoon(30, $request->user()->shop_id);
        $notifications = Notification::query()
            ->where(fn ($q) => $q->whereHas('product', fn ($p) => $p->where('shop_id', $request->user()->shop_id))->orWhereNull('product_id'))
            ->latest()->paginate(50);

        return $request->expectsJson()
            ? response()->json(['notifications' => $notifications])
            : inertia('admin/NotificationsPage', ['notifications' => $notifications]);
    }

    public function markRead(Request $request, Notification $notification, NotificationService $notifications): RedirectResponse|JsonResponse
    {
        abort_unless($notification->product?->shop_id === $request->user()->shop_id || $notification->product_id === null, 404);
        $notification = $notifications->markRead($notification);

        return $request->expectsJson() ? response()->json(['notification' => $notification]) : back();
    }
}
