<?php

namespace App\Http\Controllers;

use App\Http\Requests\RefundRequest;
use App\Http\Requests\StoreSaleRequest;
use App\Models\Sale;
use App\Services\RefundService;
use App\Services\SaleService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\JsonResponse;
use Inertia\Inertia;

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

        if ($request->expectsJson()) {
            $saleData = $sale->toArray();
            if ($request->user()->role === 'cashier' || $request->user()->roleRecord?->name === 'Cashier') {
                foreach ($saleData['items'] ?? [] as &$item) unset($item['cost_price']);
                unset($item);
            }

            return response()->json(['sale' => $saleData], 201);
        }

        Inertia::flash('completedSale', [
            'id' => $sale->id,
            'shopId' => $sale->shop_id,
            'receiptNo' => $sale->receipt_no,
            'cashierId' => $sale->cashier_id,
            'items' => $sale->items->map(fn ($item) => [
                'id' => $item->id,
                'saleId' => $item->sale_id,
                'productId' => $item->product_id,
                'name' => $item->name,
                'unitType' => $item->unit_type ?? 'piece',
                'unitQuantity' => (float) ($item->unit_quantity ?? 1),
                'unitPrice' => (float) $item->unit_price,
                'quantity' => $item->quantity,
                'lineTotal' => (float) $item->line_total,
            ])->values()->all(),
            'payments' => $sale->payments->map(fn ($payment) => [
                'id' => $payment->id,
                'saleId' => $payment->sale_id,
                'method' => $payment->method,
                'amount' => (float) $payment->amount,
            ])->values()->all(),
            'subtotal' => (float) $sale->subtotal,
            'discount' => (float) $sale->discount,
            'total' => (float) $sale->total,
            'amountTendered' => $sale->amount_tendered === null ? null : (float) $sale->amount_tendered,
            'change' => $sale->change === null ? null : (float) $sale->change,
            'status' => $sale->status->value,
            'createdAt' => $sale->created_at?->toIso8601String(),
        ]);

        return back();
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
