<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreStaffRequest;
use App\Http\Requests\UpdateStaffRequest;
use App\Models\User;
use App\Services\StaffService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\JsonResponse;

class StaffController extends Controller
{
    public function store(StoreStaffRequest $request, StaffService $staff): RedirectResponse|JsonResponse
    {
        $user = $staff->create($request->user(), $request->validated());
        $member = $this->toStaffMember($user);

        return $request->expectsJson()
            ? response()->json(['staff' => $member], 201)
            : back()->with('createdStaff', $member);
    }

    public function update(UpdateStaffRequest $request, User $user, StaffService $staff): RedirectResponse|JsonResponse
    {
        abort_unless($user->shop_id === $request->user()->shop_id && $user->role !== 'owner', 404);
        $user = $staff->update($request->user(), $user, $request->validated());
        $member = $this->toStaffMember($user);

        return $request->expectsJson()
            ? response()->json(['staff' => $member])
            : back()->with('updatedStaff', $member);
    }

    private function toStaffMember(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'contact' => $user->phone ?: $user->email,
            'role' => $user->role,
            'active' => $user->active,
        ];
    }
}
