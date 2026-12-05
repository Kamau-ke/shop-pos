<?php

namespace App\Services;

use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ProductImportService
{
    public function __construct(private readonly ActivityLogger $activityLogger, private readonly DashboardCache $dashboardCache) {}

    /** @param array<int, array{name: string, selling_price: int|float|string, stock?: int|string|null, barcode?: string|null}> $rows */
    public function import(User $user, array $rows): int
    {
        if ($rows === []) throw ValidationException::withMessages(['products' => 'Add at least one product to import.']);

        $barcodes = collect($rows)->pluck('barcode')->filter()->map(fn ($barcode) => trim((string) $barcode));
        if ($barcodes->count() !== $barcodes->unique()->count()) {
            throw ValidationException::withMessages(['products' => 'The CSV contains duplicate barcodes.']);
        }
        $existingBarcode = DB::table('products')
            ->where('shop_id', $user->shop_id)
            ->whereIn('barcode', $barcodes)
            ->value('barcode');
        if ($existingBarcode !== null) {
            throw ValidationException::withMessages(['products' => "Barcode {$existingBarcode} is already in use."]);
        }

        return DB::transaction(function () use ($user, $rows): int {
            $timestamp = now();
            $prepared = [];
            foreach ($rows as $row) {
                $prepared[] = [
                    'shop_id' => $user->shop_id,
                    'name' => trim($row['name']),
                    'sku' => 'IMP-'.Str::upper(Str::random(24)),
                    'barcode' => isset($row['barcode']) && trim($row['barcode']) !== '' ? trim($row['barcode']) : null,
                    'buying_price' => 0,
                    'selling_price' => $row['selling_price'],
                    'stock' => (int) ($row['stock'] ?? 0),
                    'reorder_level' => 5,
                    'active' => true,
                    'unit_type' => 'piece',
                    'unit_quantity' => 1,
                    'vat_category' => 'standard',
                    'track_expiry' => false,
                    'created_by' => $user->id,
                    'created_at' => $timestamp,
                    'updated_at' => $timestamp,
                ];
            }

            Product::withoutEvents(function () use ($prepared): void {
                foreach (array_chunk($prepared, 500) as $chunk) DB::table('products')->insert($chunk);
            });

            $bySku = collect($prepared)->keyBy('sku');
            $products = DB::table('products')->where('shop_id', $user->shop_id)->whereIn('sku', $bySku->keys())->get(['id', 'sku', 'stock']);
            $batches = [];
            foreach ($products as $product) {
                if ((int) $product->stock < 1) continue;
                $batches[] = [
                    'product_id' => $product->id,
                    'batch_no' => 'IMPORT-'.$product->sku,
                    'quantity_received' => $product->stock,
                    'quantity_remaining' => $product->stock,
                    'buying_price' => 0,
                    'received_at' => $timestamp,
                    'created_at' => $timestamp,
                    'updated_at' => $timestamp,
                ];
            }
            foreach (array_chunk($batches, 500) as $chunk) DB::table('batches')->insert($chunk);

            $stockProductIds = $products->where('stock', '>', 0)->pluck('id');
            $batchNos = $products->where('stock', '>', 0)->map(fn ($product) => 'IMPORT-'.$product->sku);
            $batchIds = DB::table('batches')
                ->whereIn('product_id', $stockProductIds)
                ->whereIn('batch_no', $batchNos)
                ->get(['id', 'product_id'])
                ->pluck('id', 'product_id');
            $movements = [];
            foreach ($products as $product) {
                if ((int) $product->stock < 1) continue;
                $movements[] = [
                    'product_id' => $product->id,
                    'batch_id' => $batchIds[$product->id],
                    'quantity_change' => $product->stock,
                    'reason' => 'restock',
                    'note' => 'Opening stock added by product CSV import',
                    'created_by' => $user->id,
                    'created_at' => $timestamp,
                    'updated_at' => $timestamp,
                ];
            }
            foreach (array_chunk($movements, 500) as $chunk) DB::table('stock_movements')->insert($chunk);

            $this->activityLogger->log($user, 'products.imported', null, null, ['count' => count($prepared)]);
            $this->dashboardCache->invalidateAfterCommit((int) $user->shop_id);

            return count($prepared);
        });
    }
}
