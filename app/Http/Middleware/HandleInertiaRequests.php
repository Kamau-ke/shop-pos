<?php

namespace App\Http\Middleware;

use App\Models\Permission;
use App\Models\Role;
use App\Services\StaffService;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'shopName' => fn () => $request->user()?->shop?->name,
            'auth' => [
                'user' => $user?->only(['id', 'name', 'email', 'phone', 'role', 'active']),
                'permissions' => $user?->permissionCodes() ?? [],
                'isAdmin' => $user?->isAdmin() ?? false,
            ],
            'roleOptions' => fn () => $user && ($user->isAdmin() || in_array('staff.manage', $user->permissionCodes(), true)) ? $this->roleOptions() : [],
            'rolesAdmin' => fn () => $user && ($user->isAdmin() || in_array('roles.manage', $user->permissionCodes(), true)) ? $this->rolesAdmin() : null,
            'flash' => [
                'createdProduct' => fn () => $request->session()->get('createdProduct'),
                'updatedProduct' => fn () => $request->session()->get('updatedProduct'),
                'deactivatedProductId' => fn () => $request->session()->get('deactivatedProductId'),
                'createdCategory' => fn () => $request->session()->get('createdCategory'),
                'createdStaff' => fn () => $request->session()->get('createdStaff'),
                'importedProductCount' => fn () => $request->session()->get('importedProductCount'),
            ],
        ];
    }

    private function roleOptions(): array
    {
        app(StaffService::class)->ensureDefaultRoles();

        return Role::query()->where('name', '!=', 'Admin')->orderBy('name')->pluck('name')
            ->map(fn (string $name) => ['value' => mb_strtolower($name), 'label' => $name])->values()->all();
    }

    private function rolesAdmin(): array
    {
        app(StaffService::class)->ensureDefaultRoles();

        return [
            'roles' => Role::query()->with('permissions:id,code')->withCount('users')->orderByRaw("name = 'Admin' desc")->orderBy('name')->get()
                ->map(fn (Role $role) => [
                    'id' => $role->id,
                    'name' => $role->name,
                    'builtIn' => (bool) $role->is_system,
                    'isAdmin' => $role->name === 'Admin',
                    'users' => $role->users_count,
                    'permissions' => $role->permissions->pluck('code')->values()->all(),
                ])->values()->all(),
            'permissions' => Permission::query()->orderBy('group')->orderBy('code')->get(['code', 'group'])->map->only(['code', 'group'])->values()->all(),
        ];
    }
}
