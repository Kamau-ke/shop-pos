<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Batch;
use App\Models\category as Category;
use App\Models\Shift;
use App\Models\User;
use App\Services\ShiftService;
use Illuminate\Http\Request;
use Inertia\Response;

class PosController extends Controller
{
    public function sale(Request $request, ShiftService $shiftService): Response
    {
        $canViewCosts = $request->user()->role !== 'cashier' && $request->user()->roleRecord?->name !== 'Cashier';
        $productsAsOf = now();
        $productColumns = ['id', 'shop_id', 'category_id', 'name', 'unit_type', 'unit_quantity', 'sku', 'barcode', 'selling_price', 'stock', 'reorder_level', 'active', 'vat_category', 'track_expiry'];
        if ($canViewCosts) $productColumns[] = 'buying_price';
        $products = Product::query()
            ->active()
            ->where('shop_id', $request->user()->shop_id)
            ->where('updated_at', '<=', $productsAsOf)
            ->select($productColumns)
            ->with('category:id,name')
            ->orderBy('name')
            ->get()
            ->map(function (Product $product) use ($canViewCosts): array {
                $data = [
                'id' => $product->id,
                'shopId' => $product->shop_id,
                'categoryId' => match ($product->category?->name) {
                    'Drinks' => 1,
                    'Bakery' => 2,
                    'Snacks' => 3,
                    'Household' => 4,
                    default => $product->category_id,
                },
                'categoryName' => $product->category?->name,
                'name' => $product->name,
                'unitType' => $product->unit_type ?? 'piece',
                'unitQuantity' => (float) ($product->unit_quantity ?? 1),
                'sku' => $product->sku,
                'barcode' => $product->barcode,
                'sellingPrice' => (float) $product->selling_price,
                'stock' => (int) ($product->stock ?? 0),
                'reorderLevel' => (int) $product->reorder_level,
                'active' => (bool) $product->active,
                'vatCategory' => $product->vat_category?->value === 'zero' ? 'zero-rated' : ($product->vat_category?->value ?? 'standard'),
                'trackExpiry' => (bool) $product->track_expiry,
                ];
                if ($canViewCosts) $data['buyingPrice'] = (float) $product->buying_price;
                return $data;
            })
            ->values();

        $staff = User::query()
            ->where('shop_id', $request->user()->shop_id)
            ->orderBy('name')
            ->get()
            ->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'contact' => $user->phone ?: $user->email,
                'role' => $user->role,
                'active' => (bool) $user->active,
            ])
            ->values();

        $serializeShift = fn (Shift $shift): array => [
            'id' => $shift->id,
            'openedAt' => $shift->opened_at?->toIso8601String(),
            'openingCash' => (float) $shift->opening_cash,
            'closedAt' => $shift->closed_at?->toIso8601String(),
            'countedCash' => $shift->counted_cash === null ? null : (float) $shift->counted_cash,
            'expectedCash' => $shift->expected_cash === null ? $shiftService->expectedCash($shift) : (float) $shift->expected_cash,
            'open' => $shift->closed_at === null,
        ];
        $currentShiftModel = Shift::query()
            ->where('cashier_id', $request->user()->id)
            ->whereNull('closed_at')
            ->first();
        $currentShift = $currentShiftModel ? $serializeShift($currentShiftModel) : null;
        $shiftHistory = Shift::query()
            ->where('cashier_id', $request->user()->id)
            ->latest('opened_at')
            ->limit(10)
            ->get()
            ->map($serializeShift)
            ->values();

        $categories = Category::query()->where('shop_id', $request->user()->shop_id)->orderBy('name')->pluck('name')->values();
        $expiryLots = Batch::query()
            ->where('quantity_remaining', '>', 0)
            ->whereBetween('expiry_date', [today(), today()->addDays(30)])
            ->whereHas('product', fn ($query) => $query->where('shop_id', $request->user()->shop_id)->where('active', true))
            ->with(['product:id,shop_id,category_id,name,unit_type,unit_quantity,sku,barcode,selling_price,stock,reorder_level,active', 'product.category:id,name'])
            ->orderBy('expiry_date')
            ->orderBy('id')
            ->get()
            ->map(fn (Batch $batch) => [
                'id' => $batch->id,
                'expiryDate' => $batch->expiry_date?->toDateString(),
                'daysRemaining' => (int) today()->diffInDays($batch->expiry_date),
                'quantityRemaining' => (int) $batch->quantity_remaining,
                'product' => [
                    'id' => $batch->product->id,
                    'shopId' => $batch->product->shop_id,
                    'categoryId' => match ($batch->product->category?->name) {
                        'Drinks' => 1,
                        'Bakery' => 2,
                        'Snacks' => 3,
                        'Household' => 4,
                        default => $batch->product->category_id,
                    },
                    'categoryName' => $batch->product->category?->name,
                    'name' => $batch->product->name,
                    'unitType' => $batch->product->unit_type ?? 'piece',
                    'unitQuantity' => (float) ($batch->product->unit_quantity ?? 1),
                    'sku' => $batch->product->sku,
                    'barcode' => $batch->product->barcode,
                    'sellingPrice' => (float) $batch->product->selling_price,
                    'stock' => (int) $batch->product->stock,
                    'reorderLevel' => (int) $batch->product->reorder_level,
                    'active' => (bool) $batch->product->active,
                ],
            ])
            ->values();

        return inertia('app', ['products' => $products, 'productsAsOf' => $productsAsOf->toIso8601String(), 'categories' => $categories, 'expiryLots' => $expiryLots, 'staff' => $staff, 'currentShift' => $currentShift, 'shiftHistory' => $shiftHistory]);
    }
}
