<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreStaffRequest;
use App\Http\Requests\ResetStaffPinRequest;
use App\Http\Requests\UpdateStaffRequest;
use App\Models\User;
use App\Services\StaffService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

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

    public function resetPin(ResetStaffPinRequest $request, User $user, StaffService $staff): RedirectResponse|JsonResponse
    {
        abort_unless($user->shop_id === $request->user()->shop_id && $user->role !== 'owner', 404);
        $staff->resetPin($request->user(), $user, $request->validated('pin'));

        return $request->expectsJson()
            ? response()->json(['message' => 'Staff PIN reset.'])
            : back()->with('status', 'Staff PIN reset.');
    }

    public function setActive(Request $request, User $user, StaffService $staff): RedirectResponse|JsonResponse
    {
        abort_unless($user->shop_id === $request->user()->shop_id && $user->role !== 'owner', 404);
        $data = $request->validate(['active' => ['required', 'boolean']]);
        $member = $this->toStaffMember($staff->setActive($request->user(), $user, (bool) $data['active']));

        return $request->expectsJson() ? response()->json(['staff' => $member]) : back()->with('updatedStaff', $member);
    }

    public function resetCredentials(Request $request, User $user, StaffService $staff): RedirectResponse|JsonResponse
    {
        abort_unless($user->shop_id === $request->user()->shop_id && $user->role !== 'owner', 404);
        $data = $request->validate([
            'password' => ['nullable', 'string', 'min:8', 'max:255', 'required_without:pin', 'prohibits:pin'],
            'pin' => ['nullable', 'string', 'regex:/^\\d{6,8}$/', 'required_without:password'],
        ], ['pin.regex' => 'A PIN has 6 to 8 digits.']);
        $member = $this->toStaffMember($staff->resetCredentials($request->user(), $user, $data['password'] ?? null, $data['pin'] ?? null));

        return $request->expectsJson() ? response()->json(['staff' => $member]) : back()->with('updatedStaff', $member);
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
