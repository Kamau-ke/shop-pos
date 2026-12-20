<?php

namespace App\Services;

use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use App\Support\PinUniqueness;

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
            $role = $this->resolveRole($data['role']);

            $phoneOnly = empty($data['email']);
            $user = User::create([
                'shop_id' => $creator->shop_id,
                'name' => $data['name'],
                'email' => $data['email'] ?: null,
                'phone' => $data['phone'] ?: null,
                'role' => mb_strtolower($role->name),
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
            $role = $this->resolveRole($data['role']);
            $staff->update([
                'name' => $data['name'],
                'email' => $data['email'] ?: null,
                'phone' => $data['phone'] ?: null,
                'role' => mb_strtolower($role->name),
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
        if (! PinUniqueness::isAvailable($pin, $staff->id)) {
            throw ValidationException::withMessages(['pin' => 'This PIN is already assigned to another user. Choose a unique PIN.']);
        }
        return DB::transaction(function () use ($actor, $staff, $pin) {
            $hadPin = (bool) $staff->pin;
            $staff->pin = $pin;
            $staff->save();

            $this->activityLogger->log($actor, 'staff.pin_reset', $staff, ['pin_set' => $hadPin], ['pin_set' => true]);

            return $staff->refresh();
        });
    }

    public function ensureDefaultRoles(): void
    {
        $expectedPermissions = array_sum(array_map('count', self::PERMISSION_GROUPS));
        if (Permission::query()->count() >= $expectedPermissions
            && Role::query()->whereIn('name', array_keys(self::ROLE_PERMISSIONS))->count() === count(self::ROLE_PERMISSIONS)) {
            return;
        }

        foreach (self::PERMISSION_GROUPS as $group => $codes) {
            foreach ($codes as $code) {
                Permission::firstOrCreate(['code' => $code], ['group' => $group]);
            }
        }

        foreach (self::ROLE_PERMISSIONS as $name => $codes) {
            $role = Role::firstOrCreate(['name' => $name], ['is_system' => true]);
            if ($role->wasRecentlyCreated) {
                $role->permissions()->sync(Permission::query()->whereIn('code', $codes)->pluck('id'));
            }
        }

    }

    private function resolveRole(string $value): Role
    {
        $this->ensureDefaultRoles();
        $role = Role::query()->whereRaw('LOWER(name) = ?', [mb_strtolower(trim($value))])->first();
        if (! $role || $role->name === 'Admin') {
            throw ValidationException::withMessages(['role' => 'Choose one of the roles set up for this shop.']);
        }

        return $role;
    }

    public function setActive(User $actor, User $staff, bool $active): User
    {
        if ($staff->id === $actor->id) {
            throw ValidationException::withMessages(['active' => 'You cannot change your own account status.']);
        }
        if (! $active && $staff->isAdmin()) {
            $otherAdmins = User::query()->where('shop_id', $staff->shop_id)->where('active', true)->where('id', '!=', $staff->id)->get()->filter(fn (User $user) => $user->isAdmin());
            if ($otherAdmins->isEmpty()) {
                throw ValidationException::withMessages(['active' => 'Keep at least one active admin.']);
            }
        }

        $before = ['active' => $staff->active];
        $staff->update(['active' => $active]);
        if (! $active) $this->endSessions($staff);
        $this->activityLogger->log($actor, $active ? 'staff.activated' : 'staff.deactivated', $staff, $before, ['active' => $active]);

        return $staff->refresh();
    }

    public function resetCredentials(User $actor, User $staff, ?string $password, ?string $pin): User
    {
        if ($actor->id === $staff->id) {
            throw ValidationException::withMessages(['password' => 'You cannot reset credentials for your own account here.']);
        }
        if (($password === null) === ($pin === null)) {
            throw ValidationException::withMessages(['password' => 'Set either a new password or a new PIN.']);
        }
        if ($pin !== null && ! PinUniqueness::isAvailable($pin, $staff->id)) {
            throw ValidationException::withMessages(['pin' => 'This PIN is already assigned to another user. Choose a unique PIN.']);
        }

        if ($password !== null) {
            $staff->password = $password;
            $staff->pin = null;
        } else {
            $staff->pin = $pin;
        }
        $staff->save();
        $this->endSessions($staff);
        $this->activityLogger->log($actor, 'staff.credentials_reset', $staff, null, ['type' => $password !== null ? 'password' : 'pin']);

        return $staff->refresh();
    }

    private function endSessions(User $staff): void
    {
        if (config('session.driver') === 'database') {
            DB::table(config('session.table', 'sessions'))->where('user_id', $staff->id)->delete();
        }
    }
}
