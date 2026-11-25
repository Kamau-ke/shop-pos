<?php

namespace App\Http\Controllers;

use App\Models\DiscountApproval;
use App\Services\DiscountService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class DiscountApprovalController extends Controller
{
    public function request(Request $request, DiscountService $discounts): RedirectResponse|JsonResponse
    {
        $data = $request->validate(['amount' => ['required', 'numeric', 'gt:0'], 'reason' => ['required', 'string', 'max:2000']]);
        $approval = $discounts->request($request->user(), (float) $data['amount'], $data['reason']);

        return $request->expectsJson() ? response()->json(['approval' => $approval], 201) : back()->with('discountApprovalId', $approval->id);
    }

    public function approve(DiscountApproval $discountApproval, Request $request, DiscountService $discounts): RedirectResponse|JsonResponse
    {
        $approval = $discounts->approve($discountApproval, $request->user());

        return $request->expectsJson() ? response()->json(['approval' => $approval]) : back()->with('discountApprovalStatus', 'approved');
    }

    public function reject(DiscountApproval $discountApproval, Request $request, DiscountService $discounts): RedirectResponse|JsonResponse
    {
        $approval = $discounts->reject($discountApproval, $request->user());

        return $request->expectsJson() ? response()->json(['approval' => $approval]) : back()->with('discountApprovalStatus', 'rejected');
    }
}
