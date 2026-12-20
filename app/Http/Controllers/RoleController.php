<?php

namespace App\Http\Controllers;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class RoleController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:50', function (string $attribute, mixed $value, \Closure $fail): void {
                if (Role::query()->whereRaw('LOWER(name) = ?', [mb_strtolower(trim((string) $value))])->exists()) {
                    $fail('A role with this name already exists.');
                }
            }],
            'permissions' => ['array'],
            'permissions.*' => ['string', Rule::exists('permissions', 'code')],
        ]);

        $role = Role::create(['name' => trim($data['name']), 'is_system' => false]);
        $role->permissions()->sync(Permission::query()->whereIn('code', $data['permissions'] ?? [])->pluck('id'));

        return back()->with('success', 'Role created.');
    }

    public function update(Request $request, Role $role): RedirectResponse
    {
        abort_if($role->name === 'Admin', 403, 'The Admin role always has full access.');
        $data = $request->validate([
            'permissions' => ['present', 'array'],
            'permissions.*' => ['string', Rule::exists('permissions', 'code')],
        ]);
        $role->permissions()->sync(Permission::query()->whereIn('code', $data['permissions'])->pluck('id'));

        return back()->with('success', 'Role updated.');
    }

    public function destroy(Role $role): RedirectResponse
    {
        abort_if($role->name === 'Admin' || $role->is_system, 403, 'Built-in roles cannot be deleted.');
        if ($role->users()->exists()) {
            throw ValidationException::withMessages(['role' => 'Move this role’s staff to another role before deleting it.']);
        }
        $role->permissions()->detach();
        $role->delete();

        return back()->with('success', 'Role deleted.');
    }
}
