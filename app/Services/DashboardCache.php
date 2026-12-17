<?php

namespace App\Services;

use App\Enums\SaleStatus;
use App\Models\Product;
use App\Models\Sale;
use App\Models\SaleItem;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class DashboardCache
{
    public function forShop(int $shopId): array
    {
        $today = now()->toDateString();
        $dayStart = now()->startOfDay();
        $dayEnd = (clone $dayStart)->endOfDay();

        return Cache::remember("pos-dashboard:{$shopId}:{$today}", now()->addSeconds(45), function () use ($shopId, $dayStart, $dayEnd): array {
            $salesQuery = Sale::query()->where('shop_id', $shopId)->whereBetween('created_at', [$dayStart, $dayEnd])->where('status', SaleStatus::Completed->value);
            $total = (float) (clone $salesQuery)->sum('total');
            $transactions = (clone $salesQuery)->count();
            $payments = DB::table('payments')->join('sales', 'sales.id', '=', 'payments.sale_id')
                ->where('sales.shop_id', $shopId)->whereBetween('sales.created_at', [$dayStart, $dayEnd])
                ->where('sales.status', SaleStatus::Completed->value)->select('payments.method', DB::raw('SUM(payments.amount) as amount'))
                ->groupBy('payments.method')->pluck('amount', 'method');
            $salesItemSummary = SaleItem::query()->join('sales', 'sales.id', '=', 'sale_items.sale_id')
                ->join('shops', 'shops.id', '=', 'sales.shop_id')
                ->where('sales.shop_id', $shopId)->whereBetween('sales.created_at', [$dayStart, $dayEnd])
                ->where('sales.status', SaleStatus::Completed->value)
                ->selectRaw('COALESCE(SUM(sale_items.line_total - (sale_items.cost_price * sale_items.quantity) - (CASE WHEN shops.prices_include_vat = 1 THEN COALESCE(sale_items.vat_amount, 0) ELSE 0 END) - (CASE WHEN sales.subtotal > 0 THEN sales.discount * sale_items.line_total / sales.subtotal ELSE 0 END)), 0) as profit, COALESCE(SUM(sale_items.quantity), 0) as items_sold')
                ->first();
            $topProducts = SaleItem::query()->join('sales', 'sales.id', '=', 'sale_items.sale_id')
                ->where('sales.shop_id', $shopId)->whereBetween('sales.created_at', [$dayStart, $dayEnd])
                ->where('sales.status', SaleStatus::Completed->value)
                ->select('sale_items.name', DB::raw('SUM(sale_items.quantity) as quantity'))
                ->groupBy('sale_items.name')->orderByDesc('quantity')->limit(3)->get()
                ->map(fn ($row) => ['name' => $row->name, 'quantity' => (int) $row->quantity])->values();
            $lowStock = Product::query()->where('shop_id', $shopId)->where('active', true)
                ->whereColumn('stock', '<=', 'reorder_level')->orderBy('stock')->limit(20)
                ->get(['id', 'name', 'stock', 'reorder_level'])->map(fn (Product $product) => [
                    'id' => $product->id, 'name' => $product->name, 'stock' => (int) $product->stock,
                    'reorderLevel' => (int) $product->reorder_level,
                ])->values();

            return ['total' => $total, 'profit' => (float) $salesItemSummary->profit, 'itemsSold' => (int) $salesItemSummary->items_sold, 'transactions' => $transactions, 'cash' => (float) ($payments['cash'] ?? 0),
                'mpesa' => (float) ($payments['mpesa'] ?? 0), 'topProducts' => $topProducts,
                'lowStock' => $lowStock];
        });
    }

    public function invalidateAfterCommit(int $shopId): void
    {
        $key = 'pos-dashboard:'.$shopId.':'.now()->toDateString();
        DB::afterCommit(fn () => Cache::forget($key));
    }
}
