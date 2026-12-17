<?php

namespace App\Services;

use App\Enums\SaleStatus;
use App\Enums\StockMovementReason;
use App\Models\Batch;
use App\Models\Refund;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\StockMovement;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RefundService
{
    public function __construct(private readonly ActivityLogger $activityLogger, private readonly DashboardCache $dashboardCache) {}

    /** @param array<int, array{sale_item_id: int, quantity: int, restock?: bool}> $items */
    public function refund(Sale $sale, User $user, array $items, string $reason, ?string $method = null): Refund
    {
        return $this->process($sale, $user, $items, $reason, $method, 'refund');
    }

    public function void(Sale $sale, User $user, string $reason): Refund
    {
        $items = $sale->items()->get()->map(fn (SaleItem $item) => ['sale_item_id' => $item->id, 'quantity' => $item->quantity, 'restock' => true])->all();

        return $this->process($sale, $user, $items, $reason, null, 'void');
    }

    private function process(Sale $sale, User $user, array $items, string $reason, ?string $method, string $type): Refund
    {
        if ($items === [] || trim($reason) === '') throw ValidationException::withMessages(['refund' => 'Choose items and provide a reason.']);

        return DB::transaction(function () use ($sale, $user, $items, $reason, $method, $type) {
            $sale = Sale::query()->with('items')->lockForUpdate()->findOrFail($sale->id);
            if ($sale->status === SaleStatus::Voided || $sale->status === SaleStatus::Refunded) {
                throw ValidationException::withMessages(['sale' => 'This sale cannot be refunded again.']);
            }
            if ($type === 'void' && $sale->status !== SaleStatus::Completed) {
                throw ValidationException::withMessages(['sale' => 'Only a sale with no refunds can be voided. Refund the remaining items instead.']);
            }
            $refund = Refund::create(['sale_id' => $sale->id, 'type' => $type, 'reason' => $reason, 'method' => $method, 'total' => 0, 'created_by' => $user->id]);
            $total = 0.0;

            foreach ($items as $entry) {
                $saleItem = $sale->items->firstWhere('id', (int) $entry['sale_item_id']);
                $quantity = (int) ($entry['quantity'] ?? 0);
                if (! $saleItem || $quantity < 1) throw ValidationException::withMessages(['items' => 'A refund item or quantity is invalid.']);

                $alreadyRefunded = (int) $saleItem->refundItems()->whereHas('refund', fn ($q) => $q->whereIn('type', ['refund', 'void']))->sum('quantity');
                if ($quantity + $alreadyRefunded > $saleItem->quantity) throw ValidationException::withMessages(['items' => 'Refund quantity exceeds the quantity sold.']);

                $discountFactor = (float) $sale->subtotal > 0 ? (float) $sale->total / (float) $sale->subtotal : 0;
                $lineRefund = round((float) $saleItem->unit_price * $quantity * $discountFactor, 2);
                $total += $lineRefund;
                $restock = (bool) ($entry['restock'] ?? false);
                $refundItem = $refund->items()->create(['sale_item_id' => $saleItem->id, 'quantity' => $quantity, 'restock' => $restock]);

                if ($restock) {
                    $batch = $saleItem->batch_id
                        ? Batch::query()->lockForUpdate()->find($saleItem->batch_id)
                        : null;
                    if (! $batch) {
                        $batch = Batch::create([
                            'product_id' => $saleItem->product_id,
                            'batch_no' => 'RETURN-'.$refund->id,
                            'quantity_received' => 0,
                            'quantity_remaining' => 0,
                            'buying_price' => $saleItem->cost_price,
                            'received_at' => now(),
                        ]);
                    }
                    $batch->increment('quantity_remaining', $quantity);
                    if ($batch->quantity_received < $batch->quantity_remaining) $batch->update(['quantity_received' => $batch->quantity_remaining]);
                    $product = $batch->product()->lockForUpdate()->firstOrFail();
                    $product->increment('stock', $quantity);
                    StockMovement::create([
                        'product_id' => $product->id,
                        'batch_id' => $batch->id,
                        'refund_id' => $refund->id,
                        'quantity_change' => $quantity,
                        'reason' => StockMovementReason::Refund->value,
                        'note' => 'Customer return '.$reason,
                        'created_by' => $user->id,
                    ]);
                }
            }

            $previousRefunds = round((float) $sale->refunds()->where('id', '!=', $refund->id)->sum('total'), 2);
            $refundable = round((float) $sale->total - $previousRefunds, 2);
            $total = round($total, 2);
            // Per-line rounding can leave a few cents of drift; absorb it, but never refund meaningfully more than was paid.
            if ($total - $refundable > 0.05) {
                throw ValidationException::withMessages(['items' => 'Refund total cannot be greater than the amount paid for the sale.']);
            }
            $remainingItems = $sale->items()->get()->contains(fn (SaleItem $item) => (int) $item->refundItems()->sum('quantity') < $item->quantity);
            // Refunding the last items hands back exactly what is left, so the sale always settles to the cent.
            $total = $remainingItems ? min($total, $refundable) : $refundable;
            $refund->update(['total' => $total]);
            $sale->update(['status' => $type === 'void' ? SaleStatus::Voided : ($remainingItems ? SaleStatus::PartiallyRefunded : SaleStatus::Refunded)]);
            $this->activityLogger->log($user, $type === 'void' ? 'sale.voided' : 'sale.refunded', $sale, null, ['refund_id' => $refund->id, 'total' => $refund->total]);
            $this->dashboardCache->invalidateAfterCommit((int) $sale->shop_id);

            return $refund->load('items');
        });
    }
}
