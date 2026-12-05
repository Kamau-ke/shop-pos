<?php

namespace App\Services;

use App\Enums\StockMovementReason;
use App\Models\Batch;
use App\Models\Product;
use App\Models\StockMovement;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class StockService
{
    public function __construct(private readonly ActivityLogger $activityLogger, private readonly DashboardCache $dashboardCache) {}

    public function receive(Product $product, int $quantity, float $buyingPrice, ?User $user = null, array $attributes = []): Batch
    {
        if ($quantity < 1 || $buyingPrice < 0) {
            throw ValidationException::withMessages(['quantity' => 'Stock quantity must be positive and cost cannot be negative.']);
        }

        return DB::transaction(function () use ($product, $quantity, $buyingPrice, $user, $attributes) {
            $product = Product::query()->lockForUpdate()->findOrFail($product->id);
            $batch = $product->batches()->create([
                'supplier_id' => $attributes['supplier_id'] ?? $product->supplier_id,
                'batch_no' => $attributes['batch_no'] ?? null,
                'expiry_date' => $attributes['expiry_date'] ?? null,
                'quantity_received' => $quantity,
                'quantity_remaining' => $quantity,
                'buying_price' => $buyingPrice,
                'received_at' => now(),
            ]);
            $product->increment('stock', $quantity);
            $product->update(['buying_price' => $buyingPrice]);
            $this->movement($product, $batch, $quantity, StockMovementReason::Restock, $user, $attributes['note'] ?? 'Stock received');
            $this->dashboardCache->invalidateAfterCommit((int) $product->shop_id);
            app()->terminating(fn () => $this->activityLogger->log($user, 'stock.received', $batch, null, ['quantity' => $quantity, 'buying_price' => $buyingPrice]));

            return $batch;
        });
    }

    public function adjust(Batch $batch, int $change, string $reason, string $note, ?User $user = null): Batch
    {
        if ($change === 0 || trim($note) === '') {
            throw ValidationException::withMessages(['note' => 'A non-zero adjustment and a reason are required.']);
        }
        if (! in_array($reason, [StockMovementReason::Adjustment->value, StockMovementReason::Expired->value], true)) {
            throw ValidationException::withMessages(['reason' => 'This stock movement reason is not allowed.']);
        }
        if ($reason === StockMovementReason::Expired->value && $change >= 0) {
            throw ValidationException::withMessages(['change' => 'Expired stock must be written off with a negative quantity.']);
        }

        return DB::transaction(function () use ($batch, $change, $reason, $note, $user) {
            $batch = Batch::query()->lockForUpdate()->findOrFail($batch->id);
            if ($batch->quantity_remaining + $change < 0) {
                throw ValidationException::withMessages(['quantity' => 'The adjustment cannot make stock negative.']);
            }
            $batch->increment('quantity_remaining', $change);
            $batch->product()->lockForUpdate()->firstOrFail()->increment('stock', $change);
            $this->movement($batch->product, $batch, $change, StockMovementReason::from($reason), $user, $note);
            $this->dashboardCache->invalidateAfterCommit((int) $batch->product->shop_id);
            $batch = $batch->refresh();
            app()->terminating(fn () => $this->activityLogger->log($user, 'stock.adjusted', $batch, null, ['change' => $change, 'reason' => $reason, 'note' => $note]));

            return $batch;
        });
    }

    public function available(Product|int $product): int
    {
        $productId = $product instanceof Product ? $product->id : $product;

        return (int) Batch::query()->sellable()->where('product_id', $productId)->sum('quantity_remaining');
    }

    /** @return Collection<int, array{batch: Batch, quantity: int}> */
    public function takeFromBatches(Product $product, int $quantity, ?User $user = null, ?int $saleId = null, bool $productLocked = false): Collection
    {
        if ($quantity < 1) {
            throw ValidationException::withMessages(['quantity' => 'Sale quantity must be positive.']);
        }

        if (! $productLocked) {
            $product = Product::query()->lockForUpdate()->findOrFail($product->id);
        }
        $batches = $product->batches()->sellable()->orderByRaw('expiry_date IS NULL, expiry_date ASC')->lockForUpdate()->get();
        if ($batches->sum('quantity_remaining') < $quantity) {
            throw ValidationException::withMessages(['stock' => "Not enough sellable stock for {$product->name}."]);
        }

        $remaining = $quantity;
        $taken = collect();
        foreach ($batches as $batch) {
            if ($remaining === 0) break;
            $take = min($remaining, $batch->quantity_remaining);
            $batch->decrement('quantity_remaining', $take);
            $this->movement($product, $batch, -$take, StockMovementReason::Sale, $user, 'Sale stock deduction', $saleId);
            $taken->push(['batch' => $batch->refresh(), 'quantity' => $take]);
            $remaining -= $take;
        }
        $product->decrement('stock', $quantity);

        return $taken;
    }

    private function movement(Product $product, Batch $batch, int $change, StockMovementReason $reason, ?User $user, string $note, ?int $saleId = null): StockMovement
    {
        return StockMovement::create([
            'product_id' => $product->id,
            'batch_id' => $batch->id,
            'sale_id' => $saleId,
            'quantity_change' => $change,
            'reason' => $reason->value,
            'note' => $note,
            'created_by' => $user?->id,
        ]);
    }
}
