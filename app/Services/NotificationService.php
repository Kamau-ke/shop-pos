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
    public function __construct(private readonly StockService $stockService) {}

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
        DB::transaction(function () use ($daysAhead, &$count): void {
            $today = today();
            $soon = $today->copy()->addDays($daysAhead);

            Batch::query()->where('quantity_remaining', '>', 0)->whereDate('expiry_date', '<', $today)->orderBy('id')->lockForUpdate()->chunkById(100, function ($batches) use (&$count): void {
                foreach ($batches as $batch) {
                    $quantity = (int) $batch->quantity_remaining;
                    $batch->update(['quantity_remaining' => 0]);
                    $product = Product::query()->lockForUpdate()->find($batch->product_id);
                    if ($product) $product->decrement('stock', min($quantity, (int) $product->stock));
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

            Batch::query()->with('product')->where('quantity_remaining', '>', 0)->whereBetween('expiry_date', [$today, $soon])->orderBy('id')->chunkById(100, function ($batches): void {
                foreach ($batches as $batch) {
                    Notification::firstOrCreate(
                        ['type' => 'expiry', 'product_id' => $batch->product_id, 'batch_id' => $batch->id, 'read_at' => null],
                        ['message' => "{$batch->product->name} batch {$batch->batch_no} expires on {$batch->expiry_date->toDateString()} (".$batch->quantity_remaining.' remaining).'],
                    );
                }
            });
        });

        return $count;
    }

    public function markRead(Notification $notification): Notification
    {
        $notification->update(['read_at' => now()]);

        return $notification->refresh();
    }
}
