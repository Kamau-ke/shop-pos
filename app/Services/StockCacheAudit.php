<?php

namespace App\Services;

use App\Models\Product;
use Illuminate\Support\Facades\DB;

class StockCacheAudit
{
    public function __construct(private readonly DashboardCache $dashboardCache) {}

    /** @param callable(int, int, int): void $onMismatch */
    public function check(callable $onMismatch): int
    {
        $mismatches = 0;
        Product::query()->select(['id', 'shop_id', 'stock'])->chunkById(500, function ($products) use ($onMismatch, &$mismatches): void {
            $ledger = DB::table('stock_movements')
                ->whereIn('product_id', $products->pluck('id'))
                ->select('product_id', DB::raw('SUM(quantity_change) AS ledger_stock'))
                ->groupBy('product_id')
                ->pluck('ledger_stock', 'product_id');

            foreach ($products as $product) {
                $ledgerStock = (int) ($ledger[$product->id] ?? 0);
                if ((int) $product->stock === $ledgerStock) continue;
                $mismatches++;
                $onMismatch((int) $product->id, (int) $product->stock, $ledgerStock);
            }
        });

        return $mismatches;
    }

    /** @return array{corrected: int, negative: int} */
    public function rebuild(callable $onNegative): array
    {
        $corrected = 0;
        $negative = 0;
        $shopIds = [];
        Product::query()->select(['id', 'shop_id', 'stock'])->chunkById(500, function ($products) use ($onNegative, &$corrected, &$negative, &$shopIds): void {
            $ledger = DB::table('stock_movements')
                ->whereIn('product_id', $products->pluck('id'))
                ->select('product_id', DB::raw('SUM(quantity_change) AS ledger_stock'))
                ->groupBy('product_id')
                ->pluck('ledger_stock', 'product_id');

            foreach ($products as $product) {
                $ledgerStock = (int) ($ledger[$product->id] ?? 0);
                if ($ledgerStock < 0) {
                    $negative++;
                    $onNegative((int) $product->id, $ledgerStock);
                    continue;
                }
                if ((int) $product->stock === $ledgerStock) continue;

                DB::table('products')->where('id', $product->id)->update(['stock' => $ledgerStock, 'updated_at' => now()]);
                $shopIds[(int) $product->shop_id] = true;
                $corrected++;
            }
        });
        foreach (array_keys($shopIds) as $shopId) $this->dashboardCache->invalidateAfterCommit($shopId);

        return compact('corrected', 'negative');
    }
}
