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
use Illuminate\Database\UniqueConstraintViolationException;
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

    /** How long an approved discount stays usable, in minutes. */
    private const APPROVAL_TTL_MINUTES = 60;

    /**
     * @param  array<int, array{product_id: int, quantity: int}>  $items
     * @param  array{method: string, amount: float, reference?: string|null, customer_name?: string|null}  $payment
     */
    public function create(User $cashier, array $items, array $payment, ?string $idempotencyKey = null, float $discount = 0, ?int $discountApprovalId = null): Sale
    {
        if ($items === [] || $discount < 0) {
            throw ValidationException::withMessages(['items' => 'Add at least one item and use a valid discount.']);
        }

        try {
            return DB::transaction(fn () => $this->createInTransaction($cashier, $items, $payment, $idempotencyKey, $discount, $discountApprovalId));
        } catch (UniqueConstraintViolationException $e) {
            // Two requests with the same idempotency key raced past the check: the unique index is the real guard.
            // Return the sale that won instead of failing the retry.
            if ($idempotencyKey !== null && ($existing = $this->existingSaleForRetry($cashier, $idempotencyKey))) {
                return $existing;
            }
            $reference = strtoupper(trim((string) ($payment['reference'] ?? '')));
            if (($payment['method'] ?? null) === 'mpesa' && $reference !== '' && Payment::query()->where('method', 'mpesa')->where('reference', $reference)->exists()) {
                throw ValidationException::withMessages(['payment.reference' => 'This M-Pesa code has already been used on another sale.']);
            }

            throw $e;
        }
    }

    private function createInTransaction(User $cashier, array $items, array $payment, ?string $idempotencyKey, float $discount, ?int $discountApprovalId): Sale
    {
        if ($idempotencyKey !== null && ($existing = $this->existingSaleForRetry($cashier, $idempotencyKey))) {
            return $existing;
        }

        $shift = Shift::query()->where('cashier_id', $cashier->id)->whereNull('closed_at')->lockForUpdate()->first();
        if (! $shift) {
            throw ValidationException::withMessages(['shift' => 'Open a shift before recording a sale.']);
        }

        $productIds = collect($items)->pluck('product_id')->map(fn ($id) => (int) $id)->unique()->values();
        $productsById = Product::query()->active()->where('shop_id', $cashier->shop_id)
            ->whereIn('id', $productIds)->orderBy('id')->lockForUpdate()->get()->keyBy('id');
        if ($productsById->count() !== $productIds->count()) {
            throw ValidationException::withMessages(['items' => 'A selected product is no longer available.']);
        }

        $shop = $cashier->shop;
        $vatRate = (float) ($shop?->vat_rate ?? 0);
        $vatApplies = (bool) $shop?->vat_registered && $vatRate > 0;
        $lines = [];
        $subtotal = 0.0;
        foreach ($items as $item) {
            $quantity = (int) ($item['quantity'] ?? 0);
            if ($quantity < 1) {
                throw ValidationException::withMessages(['items' => 'Each item quantity must be at least one.']);
            }
            $product = $productsById->get((int) $item['product_id']);
            $lineTotal = round((float) $product->selling_price * $quantity, 2);
            $vatAmount = $vatApplies && $product->vat_category === VatCategory::Standard
                ? round($shop->prices_include_vat ? $lineTotal * $vatRate / (100 + $vatRate) : $lineTotal * $vatRate / 100, 2)
                : 0.0;
            $lines[] = compact('product', 'quantity', 'lineTotal', 'vatAmount');
            $subtotal += $lineTotal;
        }
        $subtotal = round($subtotal, 2);

        if ($discount > $subtotal) {
            throw ValidationException::withMessages(['discount' => 'Discount cannot be greater than the sale subtotal.']);
        }
        $discount = round($discount, 2);
        if ($discount > 0 && ! $shop?->allow_discount) {
            throw ValidationException::withMessages(['discount' => 'Discounts are switched off in the shop settings.']);
        }
        $approval = $this->authoriseDiscount($cashier, $shop?->max_discount, $subtotal, $discount, $discountApprovalId);

        // Spread the discount over the VAT per line, so the sale's VAT total is exactly the sum of its lines.
        $vatMultiplier = $subtotal > 0 ? ($subtotal - $discount) / $subtotal : 0;
        $vatTotal = 0.0;
        foreach ($lines as &$line) {
            $line['lineVat'] = round($line['vatAmount'] * $vatMultiplier, 2);
            $vatTotal += $line['lineVat'];
        }
        unset($line);
        $vatTotal = round($vatTotal, 2);

        $taxableSubtotal = round($subtotal - $discount, 2);
        $total = round($taxableSubtotal + ($vatApplies && ! $shop->prices_include_vat ? $vatTotal : 0), 2);

        [$method, $paymentAmount, $reference, $customerName] = $this->validatePayment($payment, $total);

        Counter::query()->firstOrCreate(['name' => 'receipt'], ['value' => 0]);
        $counter = Counter::query()->where('name', 'receipt')->lockForUpdate()->firstOrFail();
        $counter->value++;
        $counter->save();

        $sale = Sale::create([
            'shop_id' => $cashier->shop_id,
            'cashier_id' => $cashier->id,
            'shift_id' => $shift->id,
            'discount_approval_id' => $approval?->id,
            'receipt_no' => now()->format('ymd').'-'.str_pad((string) $counter->value, 6, '0', STR_PAD_LEFT),
            'subtotal' => $subtotal,
            'discount' => $discount,
            'vat_total' => $vatTotal,
            'total' => $total,
            'amount_tendered' => $method === 'cash' ? $paymentAmount : null,
            'change' => $method === 'cash' ? max(0, round($paymentAmount - $total, 2)) : null,
            'status' => SaleStatus::Completed,
            'idempotency_key' => $idempotencyKey,
        ]);

        foreach ($lines as $line) {
            $allocations = $this->stockService->takeFromBatches($line['product'], $line['quantity'], $cashier, $sale->id, true)->values();
            $allocatedTotal = 0.0;
            $allocatedVat = 0.0;
            foreach ($allocations as $index => $allocation) {
                $isLast = $index === $allocations->count() - 1;
                $qty = $allocation['quantity'];
                // The last batch takes the remainder so rounding never makes the lines drift from the line total.
                $share = $isLast ? round($line['lineTotal'] - $allocatedTotal, 2) : round($line['lineTotal'] * $qty / $line['quantity'], 2);
                $vatShare = $isLast ? round($line['lineVat'] - $allocatedVat, 2) : round($line['lineVat'] * $qty / $line['quantity'], 2);
                $allocatedTotal += $share;
                $allocatedVat += $vatShare;

                $sale->items()->create([
                    'product_id' => $line['product']->id,
                    'batch_id' => $allocation['batch']->id,
                    'name' => $line['product']->name,
                    'unit_type' => $line['product']->unit_type ?? 'piece',
                    'unit_quantity' => $line['product']->unit_quantity ?? 1,
                    'unit_price' => $line['product']->selling_price,
                    'cost_price' => $allocation['batch']->buying_price,
                    'vat_amount' => $vatShare,
                    'quantity' => $qty,
                    'line_total' => $share,
                ]);
            }
        }

        Payment::create([
            'sale_id' => $sale->id,
            'method' => $method,
            // Cash is stored as what the sale cost (the change goes back to the customer);
            // M-Pesa and credit can never record more than the sale is worth.
            'amount' => $method === 'credit' ? min($paymentAmount, $total) : $total,
            'reference' => $reference,
            'customer_name' => $customerName,
        ]);

        $approval?->update(['status' => DiscountApprovalStatus::Used]);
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
    }

    /**
     * Small discounts (up to the shop's max_discount %) need no approval. Anything bigger needs an
     * approval the same cashier requested, that a different person approved, and that is still fresh.
     */
    private function authoriseDiscount(User $cashier, mixed $maxDiscountPercent, float $subtotal, float $discount, ?int $approvalId): ?DiscountApproval
    {
        if ($discount <= 0) {
            return null;
        }

        $freeLimit = round($subtotal * (float) $maxDiscountPercent / 100, 2);
        if ($approvalId === null && $discount <= $freeLimit) {
            return null;
        }

        $approval = $approvalId === null ? null : DiscountApproval::query()->whereKey($approvalId)->lockForUpdate()->first();
        $valid = $approval
            && $approval->status === DiscountApprovalStatus::Approved
            && (int) $approval->requested_by === $cashier->id
            && (int) $approval->approved_by !== $cashier->id
            && (float) $approval->amount >= $discount
            && $approval->updated_at->gte(now()->subMinutes(self::APPROVAL_TTL_MINUTES));
        if (! $valid) {
            throw ValidationException::withMessages(['discount' => 'This discount needs a fresh approval, requested by you, for the same or a greater amount.']);
        }

        return $approval;
    }

    private function existingSaleForRetry(User $cashier, string $idempotencyKey): ?Sale
    {
        $sale = Sale::query()->where('idempotency_key', $idempotencyKey)->first();
        if (! $sale) {
            return null;
        }
        if ((int) $sale->cashier_id !== $cashier->id || (int) $sale->shop_id !== (int) $cashier->shop_id) {
            throw ValidationException::withMessages(['idempotency_key' => 'This payment request key belongs to another sale.']);
        }

        return $sale->load(['items', 'payments']);
    }

    /** @return array{0: string, 1: float, 2: string|null, 3: string|null} */
    private function validatePayment(array $payment, float $total): array
    {
        $method = (string) ($payment['method'] ?? '');
        $amount = round((float) ($payment['amount'] ?? 0), 2);
        $reference = isset($payment['reference']) ? strtoupper(trim((string) $payment['reference'])) : null;
        $customerName = isset($payment['customer_name']) ? trim((string) $payment['customer_name']) : null;
        $reference = $reference === '' ? null : $reference;
        $customerName = $customerName === '' ? null : $customerName;

        if (! in_array($method, ['cash', 'mpesa', 'credit'], true) || $amount < 0) {
            throw ValidationException::withMessages(['payment' => 'Choose a valid payment method.']);
        }
        if ($method !== 'credit' && $amount < $total) {
            throw ValidationException::withMessages(['payment' => 'Enter enough to cover the sale.']);
        }
        if ($method === 'mpesa') {
            // The code is optional (the shop confirms M-Pesa on the phone), but when a cashier does type one
            // it must look like a real code and can only ever pay for one sale.
            if ($reference !== null && ! preg_match('/^[A-Z0-9]{10}$/', $reference)) {
                throw ValidationException::withMessages(['payment.reference' => 'An M-Pesa transaction code has 10 letters and digits.']);
            }
            if ($reference !== null && Payment::query()->where('method', 'mpesa')->where('reference', $reference)->exists()) {
                throw ValidationException::withMessages(['payment.reference' => 'This M-Pesa code has already been used on another sale.']);
            }
        } else {
            $reference = null;
        }
        if ($method === 'credit' && $customerName === null) {
            throw ValidationException::withMessages(['payment.customer_name' => 'Enter the customer\'s name for a credit sale.']);
        }

        return [$method, $amount, $reference, $method === 'credit' ? $customerName : null];
    }
}
