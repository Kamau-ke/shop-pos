<?php

namespace App\Http\Controllers;

use App\Models\Batch;
use App\Models\Product;
use App\Services\NotificationService;
use App\Services\StockService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class StockController extends Controller
{
    public function receive(Request $request, StockService $stock, NotificationService $notifications): RedirectResponse|JsonResponse
    {
        $data = $request->validate([
            'product_id' => ['required', 'integer', 'exists:products,id'],
            'quantity' => ['required', 'integer', 'min:1'],
            'buying_price' => ['required', 'numeric', 'min:0'],
            'supplier_id' => ['nullable', 'integer', Rule::exists('suppliers', 'id')->where('shop_id', $request->user()->shop_id)],
            'batch_no' => ['nullable', 'string', 'max:255'],
            'expiry_date' => ['nullable', 'date', 'after_or_equal:today'],
            'note' => ['nullable', 'string', 'max:2000'],
        ]);
        $product = Product::query()->where('shop_id', $request->user()->shop_id)->findOrFail($data['product_id']);
        if ($product->track_expiry && empty($data['expiry_date'])) {
            throw ValidationException::withMessages(['expiry_date' => 'This product tracks expiry, so enter the batch expiry date.']);
        }
        $batch = $stock->receive($product, (int) $data['quantity'], (float) $data['buying_price'], $request->user(), $data);
        $notifications->checkLowStock($product->refresh());
        $notifications->checkExpiringSoon(30, $request->user()->shop_id, $product->id);

        return $request->expectsJson() ? response()->json(['batch' => $batch], 201) : back()->with('receivedBatchId', $batch->id);
    }

    public function adjust(Request $request, StockService $stock, NotificationService $notifications): RedirectResponse|JsonResponse
    {
        $data = $request->validate([
            'batch_id' => ['required', 'integer', 'exists:batches,id'],
            'change' => ['required', 'integer', 'not_in:0'],
            'reason' => ['required', 'in:adjustment,expired'],
            'note' => ['required', 'string', 'max:2000'],
        ]);
        $batch = Batch::query()->whereHas('product', fn ($q) => $q->where('shop_id', $request->user()->shop_id))->findOrFail($data['batch_id']);
        $batch = $stock->adjust($batch, (int) $data['change'], $data['reason'], $data['note'], $request->user());
        $notifications->checkLowStock($batch->product);

        return $request->expectsJson() ? response()->json(['batch' => $batch]) : back()->with('adjustedBatchId', $batch->id);
    }
}
