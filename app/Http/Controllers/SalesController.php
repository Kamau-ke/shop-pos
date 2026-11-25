<?php

namespace App\Http\Controllers;

use App\Http\Requests\RefundRequest;
use App\Http\Requests\StoreSaleRequest;
use App\Models\Sale;
use App\Services\RefundService;
use App\Services\SaleService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\JsonResponse;

class SalesController extends Controller
{
    public function store(StoreSaleRequest $request, SaleService $sales): RedirectResponse|JsonResponse
    {
        $data = $request->validated();
        $sale = $sales->create(
            $request->user(),
            $data['items'],
            $data['payment'],
            $data['idempotency_key'] ?? null,
            (float) ($data['discount'] ?? 0),
            $data['discount_approval_id'] ?? null,
        );

        if ($request->expectsJson()) return response()->json(['sale' => $sale], 201);

        return back()->with('completedSaleId', $sale->id);
    }

    public function void(Sale $sale, RefundService $refunds): RedirectResponse|JsonResponse
    {
        abort_unless($sale->shop_id === auth()->user()->shop_id, 404);
        $refund = $refunds->void($sale, auth()->user(), request()->validate(['reason' => ['required', 'string', 'max:2000']])['reason']);

        return request()->expectsJson() ? response()->json(['refund' => $refund]) : back()->with('voidedSaleId', $sale->id);
    }

    public function refund(RefundRequest $request, Sale $sale, RefundService $refunds): RedirectResponse|JsonResponse
    {
        abort_unless($sale->shop_id === $request->user()->shop_id, 404);
        $data = $request->validated();
        $refund = $refunds->refund($sale, $request->user(), $data['items'], $data['reason'], $data['method'] ?? null);

        return $request->expectsJson() ? response()->json(['refund' => $refund]) : back()->with('refundedSaleId', $sale->id);
    }
}
