<?php

namespace App\Services;

use App\Enums\DiscountApprovalStatus;
use App\Enums\SaleStatus;
use App\Enums\VatCategory;
use App\Models\Counter;
use App\Models\DiscountApproval;
use App\Models\Payment;
use App\Models\Product;
use App\Models\Sale;
use App\Models\Shift;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SaleService
{
    public function __construct(
        private readonly StockService $stockService,
        private readonly ActivityLogger $activityLogger,
        private readonly NotificationService $notificationService,
        private readonly DashboardCache $dashboardCache,
    ) {}

    /**
     * @param  array<int, array{product_id: int, quantity: int}>  $items
     * @param  array{method: string, amount: float, customer_name?: string|null}  $payment
     */
    public function create(User $cashier, array $items, array $payment, ?string $idempotencyKey = null, float $discount = 0, ?int $discountApprovalId = null): Sale
    {
        if ($items === [] || $discount < 0) {
            throw ValidationException::withMessages(['items' => 'Add at least one item and use a valid discount.']);
        }

        return DB::transaction(function () use ($cashier, $items, $payment, $idempotencyKey, $discount, $discountApprovalId) {
            if ($idempotencyKey !== null && ($existing = Sale::query()->where('idempotency_key', $idempotencyKey)->first())) {
                return $existing->load(['items', 'payments']);
            }

            $shift = Shift::query()->where('cashier_id', $cashier->id)->whereNull('closed_at')->lockForUpdate()->first();
            if (! $shift) {
                throw ValidationException::withMessages(['shift' => 'Open a shift before recording a sale.']);
            }
            if ($idempotencyKey !== null && ($existing = Sale::query()->where('idempotency_key', $idempotencyKey)->first())) {
                return $existing->load(['items', 'payments']);
            }

            $approval = null;
            if ($discount > 0) {
                $approval = DiscountApproval::query()->whereKey($discountApprovalId)->lockForUpdate()->first();
                if (! $approval || $approval->status !== DiscountApprovalStatus::Approved || (float) $approval->amount < $discount) {
                    throw ValidationException::withMessages(['discount' => 'This discount needs an approved request for the same or greater amount.']);
                }
            }

            $productIds = collect($items)->pluck('product_id')->map(fn ($id) => (int) $id)->unique()->values();
            $productsById = Product::query()->active()->where('shop_id', $cashier->shop_id)
                ->whereIn('id', $productIds)->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            if ($idempotencyKey !== null && ($existing = Sale::query()->where('idempotency_key', $idempotencyKey)->first())) {
                return $existing->load(['items', 'payments']);
            }
            if ($productsById->count() !== $productIds->count()) {
                throw ValidationException::withMessages(['items' => 'A selected product is no longer available.']);
            }
            $shop = $cashier->shop;
            $products = [];
            $subtotal = 0.0;
            $vatTotal = 0.0;
            foreach ($items as $item) {
                $quantity = (int) ($item['quantity'] ?? 0);
                if ($quantity < 1) {
                    throw ValidationException::withMessages(['items' => 'Each item quantity must be at least one.']);
                }
                $product = $productsById->get((int) $item['product_id']);
                $lineTotal = round((float) $product->selling_price * $quantity, 2);
                $vatRate = (float) ($shop?->vat_rate ?? 0);
                $vatAmount = ! $shop?->vat_registered || $product->vat_category !== VatCategory::Standard || $vatRate <= 0
                    ? 0
                    : round($shop->prices_include_vat ? $lineTotal * $vatRate / (100 + $vatRate) : $lineTotal * $vatRate / 100, 2);
                $products[] = compact('product', 'quantity', 'lineTotal', 'vatAmount');
                $subtotal += $lineTotal;
                $vatTotal += $vatAmount;
            }

            if ($discount > $subtotal) {
                throw ValidationException::withMessages(['discount' => 'Discount cannot be greater than the sale subtotal.']);
            }
            $vatMultiplier = $subtotal > 0 ? ($subtotal - $discount) / $subtotal : 0;
            $vatTotal = round($vatTotal * $vatMultiplier, 2);
            $taxableSubtotal = round($subtotal - $discount, 2);
            $total = round($taxableSubtotal + (($cashier->shop?->vat_registered && ! $cashier->shop?->prices_include_vat) ? $vatTotal : 0), 2);
            $method = (string) ($payment['method'] ?? '');
            $paymentAmount = round((float) ($payment['amount'] ?? 0), 2);
            if (! in_array($method, ['cash', 'mpesa', 'credit'], true) || $paymentAmount < 0 || ($method !== 'credit' && $paymentAmount < $total)) {
                throw ValidationException::withMessages(['payment' => 'Choose a valid payment method and enter enough to cover the sale.']);
            }

            Counter::query()->firstOrCreate(['name' => 'receipt'], ['value' => 0]);
            $counter = Counter::query()->where('name', 'receipt')->lockForUpdate()->firstOrFail();
            if ($idempotencyKey !== null && ($existing = Sale::query()->where('idempotency_key', $idempotencyKey)->first())) {
                return $existing->load(['items', 'payments']);
            }
            $counter->value++;
            $counter->save();
            $sale = Sale::create([
                'shop_id' => $cashier->shop_id,
                'cashier_id' => $cashier->id,
                'shift_id' => $shift->id,
                'discount_approval_id' => $approval?->id,
                'receipt_no' => now()->format('ymd').'-'.str_pad((string) $counter->value, 6, '0', STR_PAD_LEFT),
                'subtotal' => round($subtotal, 2),
                'discount' => round($discount, 2),
                'vat_total' => round($vatTotal, 2),
                'total' => $total,
                'amount_tendered' => $method === 'cash' ? $paymentAmount : null,
                'change' => $method === 'cash' ? max(0, round($paymentAmount - $total, 2)) : null,
                'status' => SaleStatus::Completed,
                'idempotency_key' => $idempotencyKey,
            ]);

            foreach ($products as $line) {
                $allocations = $this->stockService->takeFromBatches($line['product'], $line['quantity'], $cashier, $sale->id, true);
                foreach ($allocations as $allocation) {
                    $batch = $allocation['batch'];
                    $qty = $allocation['quantity'];
                    $sale->items()->create([
                        'product_id' => $line['product']->id,
                        'batch_id' => $batch->id,
                        'name' => $line['product']->name,
                        'unit_type' => $line['product']->unit_type ?? 'piece',
                        'unit_quantity' => $line['product']->unit_quantity ?? 1,
                        'unit_price' => $line['product']->selling_price,
                        'cost_price' => $batch->buying_price,
                        'vat_amount' => round($line['vatAmount'] * $vatMultiplier * $qty / $line['quantity'], 2),
                        'quantity' => $qty,
                        'line_total' => round($line['lineTotal'] * $qty / $line['quantity'], 2),
                    ]);
                }
            }

            Payment::create([
                'sale_id' => $sale->id,
                'method' => $method,
                'amount' => $method === 'cash' ? $total : $paymentAmount,
                'customer_name' => $payment['customer_name'] ?? null,
            ]);

            if ($approval) {
                $approval->update(['status' => DiscountApprovalStatus::Used]);
            }
            $this->dashboardCache->invalidateAfterCommit((int) $cashier->shop_id);
            $saleId = $sale->id;
            $productIdsToCheck = $productIds->all();
            app()->terminating(function () use ($cashier, $saleId, $productIdsToCheck): void {
                $saleForLog = Sale::query()->find($saleId);
                if ($saleForLog) {
                    $this->activityLogger->log($cashier, 'sale.completed', $saleForLog, null, ['receipt_no' => $saleForLog->receipt_no, 'total' => $saleForLog->total]);
                }
                Product::query()->whereIn('id', $productIdsToCheck)->get()->each(fn (Product $product) => $this->notificationService->checkLowStock($product));
            });

            return $sale->load(['items', 'payments']);
        });
    }
}
