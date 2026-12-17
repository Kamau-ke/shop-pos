<?php

namespace App\Services;

use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class StaffService
{
    private const ROLE_PERMISSIONS = [
        'Cashier' => ['sale.sell', 'sale.hold', 'discount.request', 'sales.view_own', 'products.view'],
        'Supervisor' => ['dashboard.view', 'sale.sell', 'sale.hold', 'discount.request', 'discount.approve', 'sales.view_own', 'sales.view_all', 'products.view', 'stock.view', 'stock.receive'],
        'Manager' => ['dashboard.view', 'sale.sell', 'sale.hold', 'discount.request', 'discount.approve', 'sales.view_own', 'sales.view_all', 'sales.void', 'sales.refund', 'products.view', 'products.create', 'products.edit', 'suppliers.manage', 'stock.view', 'stock.receive', 'stock.adjust', 'reports.view', 'activity.view', 'staff.manage', 'passwords.reset', 'settings.manage'],
    ];

    private const PERMISSION_GROUPS = [
        'dashboard' => ['dashboard.view'],
        'sales' => ['sale.sell', 'sale.hold', 'sales.view_own', 'sales.view_all', 'sales.void', 'sales.refund'],
        'discounts' => ['discount.request', 'discount.approve'],
        'products' => ['products.view', 'products.create', 'products.edit'],
        'suppliers' => ['suppliers.manage'],
        'stock' => ['stock.view', 'stock.receive', 'stock.adjust'],
        'reports' => ['reports.view'],
        'audit' => ['activity.view'],
        'staff' => ['staff.manage', 'passwords.reset', 'roles.manage'],
        'settings' => ['settings.manage'],
    ];

    public function __construct(private readonly ActivityLogger $activityLogger) {}

    public function create(User $creator, array $data): User
    {
        return DB::transaction(function () use ($creator, $data) {
            $role = $this->syncRole($data['role']);

            $phoneOnly = empty($data['email']);
            $user = User::create([
                'shop_id' => $creator->shop_id,
                'name' => $data['name'],
                'email' => $data['email'] ?: null,
                'phone' => $data['phone'] ?: null,
                'role' => $data['role'],
                'role_id' => $role->id,
                'active' => true,
                'password' => $phoneOnly ? Str::random(48) : $data['password'],
                'pin' => $phoneOnly ? $data['password'] : null,
            ]);

            $this->activityLogger->log($creator, 'staff.created', $user, null, [
                'name' => $user->name,
                'role' => $user->role,
                'email' => $user->email,
                'phone' => $user->phone,
            ]);

            return $user;
        });
    }

    public function update(User $actor, User $staff, array $data): User
    {
        return DB::transaction(function () use ($actor, $staff, $data) {
            if ($staff->pin && empty($data['phone'])) {
                throw ValidationException::withMessages(['phone' => 'Keep a phone number on PIN-based accounts. PIN changes are handled separately.']);
            }

            $before = [
                'name' => $staff->name,
                'email' => $staff->email,
                'phone' => $staff->phone,
                'role' => $staff->role,
                'active' => $staff->active,
            ];
            $role = $this->syncRole($data['role']);
            $staff->update([
                'name' => $data['name'],
                'email' => $data['email'] ?: null,
                'phone' => $data['phone'] ?: null,
                'role' => $data['role'],
                'role_id' => $role->id,
            ]);
            $after = [
                'name' => $staff->name,
                'email' => $staff->email,
                'phone' => $staff->phone,
                'role' => $staff->role,
                'active' => $staff->active,
            ];
            $this->activityLogger->log($actor, 'staff.updated', $staff, $before, $after);

            return $staff->refresh();
        });
    }

    public function resetPin(User $actor, User $staff, string $pin): User
    {
        return DB::transaction(function () use ($actor, $staff, $pin) {
            $hadPin = (bool) $staff->pin;
            $staff->pin = $pin;
            $staff->save();

            $this->activityLogger->log($actor, 'staff.pin_reset', $staff, ['pin_set' => $hadPin], ['pin_set' => true]);

            return $staff->refresh();
        });
    }

    private function syncRole(string $roleValue): Role
    {
        foreach (self::PERMISSION_GROUPS as $group => $codes) {
            foreach ($codes as $code) {
                Permission::firstOrCreate(['code' => $code], ['group' => $group]);
            }
        }

        $roleName = ucfirst($roleValue);
        $role = Role::firstOrCreate(['name' => $roleName], ['is_system' => true]);
        // Only seed the defaults when the role is first created; re-syncing here would wipe any
        // permissions the owner customised every time a staff member is added or edited.
        if ($role->wasRecentlyCreated) {
            $role->permissions()->sync(Permission::query()->whereIn('code', self::ROLE_PERMISSIONS[$roleName])->pluck('id'));
        }

        return $role;
    }
}
