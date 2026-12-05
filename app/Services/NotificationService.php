<?php

namespace App\Services;

use App\Enums\StockMovementReason;
use App\Models\Batch;
use App\Models\Notification;
use App\Models\Product;
use App\Models\StockMovement;
use Illuminate\Support\Facades\DB;

class NotificationService
{
    public function __construct(private readonly StockService $stockService, private readonly DashboardCache $dashboardCache) {}

    public function checkLowStock(Product $product): ?Notification
    {
        $available = $this->stockService->available($product);
        if ($available > $product->reorder_level) return null;

        return Notification::firstOrCreate(
            ['type' => 'low_stock', 'product_id' => $product->id, 'batch_id' => null, 'read_at' => null],
            ['message' => "{$product->name} is low on stock ({$available} remaining)."],
        );
    }

    public function checkExpiry(int $daysAhead = 30): int
    {
        $count = 0;
        $shopIds = [];
        DB::transaction(function () use ($daysAhead, &$count, &$shopIds): void {
            $today = today();

            Batch::query()->where('quantity_remaining', '>', 0)->whereDate('expiry_date', '<', $today)->orderBy('id')->lockForUpdate()->chunkById(100, function ($batches) use (&$count, &$shopIds): void {
                foreach ($batches as $batch) {
                    $quantity = (int) $batch->quantity_remaining;
                    $batch->update(['quantity_remaining' => 0]);
                    $product = Product::query()->lockForUpdate()->find($batch->product_id);
                    if ($product) {
                        $product->decrement('stock', min($quantity, (int) $product->stock));
                        $shopIds[(int) $product->shop_id] = true;
                    }
                    StockMovement::create([
                        'product_id' => $batch->product_id,
                        'batch_id' => $batch->id,
                        'quantity_change' => -$quantity,
                        'reason' => StockMovementReason::Expired->value,
                        'note' => 'Expired stock written off by daily expiry check',
                    ]);
                    $count++;
                }
            });

        });

        foreach (array_keys($shopIds) as $shopId) $this->dashboardCache->invalidateAfterCommit($shopId);

        $this->checkExpiringSoon($daysAhead);

        return $count;
    }

    public function checkExpiringSoon(int $daysAhead = 30, ?int $shopId = null, ?int $productId = null): int
    {
        $today = today();
        $soon = $today->copy()->addDays($daysAhead);
        $created = 0;
        $query = Batch::query()
            ->with('product')
            ->where('quantity_remaining', '>', 0)
            ->whereBetween('expiry_date', [$today, $soon])
            ->when($shopId !== null, fn ($batches) => $batches->whereHas('product', fn ($products) => $products->where('shop_id', $shopId)))
            ->when($productId !== null, fn ($batches) => $batches->where('product_id', $productId))
            ->orderBy('id');

        $query->chunkById(100, function ($batches) use (&$created): void {
            foreach ($batches as $batch) {
                if (! $batch->product) continue;
                $message = "{$batch->product->name} batch {$batch->batch_no} expires on {$batch->expiry_date->toDateString()} ({$batch->quantity_remaining} remaining).";
                $notification = Notification::query()
                    ->where('type', 'expiry')
                    ->where('batch_id', $batch->id)
                    ->first();

                if (! $notification) {
                    Notification::create([
                        'type' => 'expiry',
                        'product_id' => $batch->product_id,
                        'batch_id' => $batch->id,
                        'message' => $message,
                    ]);
                    $created++;
                } elseif (! $notification->read_at && $notification->message !== $message) {
                    $notification->update(['message' => $message]);
                }
            }
        });

        return $created;
    }

    public function markRead(Notification $notification): Notification
    {
        $notification->update(['read_at' => now()]);

        return $notification->refresh();
    }
}
