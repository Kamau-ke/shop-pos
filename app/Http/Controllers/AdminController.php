<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\Supplier;
use App\Models\Shift;
use App\Services\ShiftService;
use Illuminate\Http\Request;

class AdminController extends Controller
{
    //

    public function index(Request $request, ?string $section = null, ?string $tab = null)
    {
        $actor = $request->user();
        $sections = [
            'dashboard' => 'Dashboard',
            'products' => 'Products',
            'reports' => 'Reports',
            'operations' => 'Operations',
            'end-of-day' => 'End of day',
            'staff' => 'Staff',
            'settings' => 'Settings',
        ];
        $tabs = [
            'mpesa-payments' => 'M-Pesa payments',
            'discount-approvals' => 'Discount approvals',
            'sale-detail' => 'Sale detail',
            'suppliers' => 'Suppliers',
            'activity-log' => 'Activity log',
            'analytics' => 'Analytics',
            'roles' => 'Roles',
            'setup-wizard' => 'Setup wizard',
            'cashier-shift' => 'Cashier shift',
        ];
        $isAdmin = $actor->role === 'owner' || $actor->roleRecord?->name === 'Admin';
        $permissions = $actor->permissionCodes();
        $can = fn (string $permission): bool => $isAdmin || in_array($permission, $permissions, true);
        $sectionPermissions = [
            'dashboard' => ['dashboard.view'],
            'products' => ['products.view'],
            'reports' => ['reports.view'],
            'end-of-day' => ['reports.view'],
            'staff' => ['staff.manage'],
            'settings' => ['settings.manage'],
        ];
        $tabPermissions = [
            'mpesa-payments' => ['sales.view_all'],
            'discount-approvals' => ['discount.approve', 'discount.request'],
            'sale-detail' => ['sales.void', 'sales.refund'],
            'suppliers' => ['suppliers.manage'],
            'activity-log' => ['activity.view'],
            'analytics' => ['reports.view'],
            'roles' => ['roles.manage'],
            'setup-wizard' => ['settings.manage'],
            'cashier-shift' => ['sales.view_all'],
        ];
        $canAll = fn (array $required): bool => $isAdmin || count(array_intersect($required, $permissions)) === count($required);

        $sectionSlug = $section;
        if ($sectionSlug === null) {
            $sectionSlug = collect(['dashboard', 'products', 'reports', 'operations', 'staff', 'settings'])
                ->first(function (string $candidate) use ($sectionPermissions, $tabPermissions, $can, $canAll): bool {
                    if ($candidate === 'operations') {
                        return collect($tabPermissions)->contains(fn (array $required): bool => $canAll($required));
                    }

                    return $canAll($sectionPermissions[$candidate]);
                });
        }
        abort_unless($sectionSlug !== null && array_key_exists($sectionSlug, $sections), 404);
        abort_if($tab !== null && $sectionSlug !== 'operations', 404);
        $tabSlug = $tab;
        if ($sectionSlug === 'operations') {
            if ($tabSlug === null) {
                $tabSlug = collect($tabPermissions)
                    ->keys()
                    ->first(fn (string $candidate): bool => $canAll($tabPermissions[$candidate]));
            }
            abort_unless($tabSlug !== null && array_key_exists($tabSlug, $tabs), 404);
            abort_unless($canAll($tabPermissions[$tabSlug]), 403);
        } else {
            abort_unless($canAll($sectionPermissions[$sectionSlug] ?? []), 403);
        }

        $staff = $can('staff.manage')
            ? User::query()
                ->where('shop_id', $actor->shop_id)
                ->orderBy('name')
                ->get()
                ->map(fn (User $user) => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'phone' => $user->phone,
                    'contact' => $user->phone ?: $user->email,
                    'role' => $user->role,
                    'active' => (bool) $user->active,
                ])
                ->values()
            : [];
        $suppliers = $can('suppliers.manage')
            ? Supplier::query()
                ->where('shop_id', $actor->shop_id)
                ->withCount('products')
                ->with('creator:id,name')
                ->orderBy('name')
                ->get()
                ->map(fn (Supplier $supplier) => [
                    'id' => $supplier->id,
                    'name' => $supplier->name,
                    'phone' => $supplier->phone,
                    'email' => $supplier->email,
                    'products' => $supplier->products_count,
                    'addedBy' => $supplier->creator?->name ?? '—',
                ])
                ->values()
            : [];
        $shifts = $canAll(['sales.view_all'])
            ? Shift::query()
                ->whereHas('cashier', fn ($query) => $query->where('shop_id', $actor->shop_id))
                ->with('cashier:id,name,role')
                ->latest('opened_at')
                ->limit(100)
                ->get()
                ->map(function (Shift $shift): array {
                    return [
                        'id' => $shift->id,
                        'cashier' => $shift->cashier?->name ?? 'Unknown',
                        'role' => $shift->cashier?->role ?? '',
                        'openedAt' => $shift->opened_at?->toIso8601String(),
                        'openingCash' => (float) $shift->opening_cash,
                        'closedAt' => $shift->closed_at?->toIso8601String(),
                        'countedCash' => $shift->counted_cash === null ? null : (float) $shift->counted_cash,
                        'expectedCash' => $shift->expected_cash === null
                            ? app(ShiftService::class)->expectedCash($shift)
                            : (float) $shift->expected_cash,
                        'open' => $shift->closed_at === null,
                    ];
                })
                ->values()
            : [];

        return inertia('admin/AdminPage', [
            'staff' => $staff,
            'suppliers' => $suppliers,
            'shifts' => $shifts,
            'initialSection' => $sections[$sectionSlug],
            'initialOperationsTab' => $sectionSlug === 'operations' ? $tabs[$tabSlug] : 'M-Pesa payments',
        ]);
    }

    
    public function createUser(){
        return inertia('CreateUser');
    }

    public function storeUser(Request $request){
        // Logic for storing user
    }

    public function createCategory(){
        return inertia('CreateCategory');
    }

    public function createProduct(){
        return inertia('CreateProduct');
    }

    public function storeProduct(Request $request){
        // Logic for storing product


    }

    public function showProducts(){
        return inertia('ShowProducts');
    }
}
