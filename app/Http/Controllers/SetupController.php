<?php

namespace App\Http\Controllers;

use App\Models\Owner;
use App\Models\User;
use App\Models\shop;
use App\Models\Counter;
use App\Models\PaymentMethod;
use App\Models\Permission;
use App\Models\Role;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SetupController extends Controller
{
    public function show()
    {
        return inertia('auth/SetupPage', [
            'available' => ! User::query()->exists(),
        ]);
    }

    public function store(Request $request)
    {
        if (User::query()->exists()) {
            throw ValidationException::withMessages([
                'shop_name' => 'Setup has already been completed.',
            ]);
        }

        $data = $request->validate([
            'shop_name' => ['required', 'string', 'max:255'],
            'name' => ['required', 'string', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:32', 'unique:users,phone'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'terms' => ['accepted'],
        ]);

        $user = DB::transaction(function () use ($data) {
            $shop = shop::create([
                'name' => $data['shop_name'],
                'address' => $data['address'] ?? null,
                'phone' => $data['phone'],
                'receipt_footer' => 'Thank you, come again',
                'currency' => 'KES',
            ]);

            $adminRole = Role::create(['name' => 'Admin', 'is_system' => true]);

            $permissionGroups = [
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
            foreach ($permissionGroups as $group => $codes) {
                foreach ($codes as $code) {
                    $permission = Permission::create(['code' => $code, 'group' => $group]);
                    $adminRole->permissions()->attach($permission);
                }
            }

            app(\App\Services\StaffService::class)->ensureDefaultRoles();
            foreach ([['cash', 'Cash'], ['mpesa', 'M-Pesa'], ['credit', 'Credit']] as [$code, $label]) {
                PaymentMethod::create(['code' => $code, 'label' => $label, 'enabled' => true]);
            }
            Counter::create(['name' => 'receipt', 'value' => 0]);

            $user = User::create([
                'shop_id' => $shop->id,
                'name' => $data['name'],
                'email' => $data['email'],
                'phone' => $data['phone'],
                'role' => 'owner',
                'role_id' => $adminRole->id,
                'active' => true,
                'password' => $data['password'],
            ]);

            Owner::create(['shop_id' => $shop->id, 'user_id' => $user->id]);

            return $user;
        });

        Auth::login($user);
        $request->session()->regenerate();

        return redirect()->route('home');
    }
}
