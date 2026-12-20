<?php

namespace App\Services;

use App\Models\Product;
use App\Models\Category;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class ProductService
{
    public function __construct(
        private readonly ActivityLogger $activityLogger,
        private readonly StockService $stockService,
        private readonly NotificationService $notificationService,
        private readonly DashboardCache $dashboardCache,
    ) {}

    public function create(User $user, array $data): Product
    {
        return DB::transaction(function () use ($user, $data) {
            $openingStock = (int) ($data['stock'] ?? 0);
            $expiryDate = $data['expiry_date'] ?? null;
            $categoryName = trim((string) ($data['category_name'] ?? ''));
            $supplierName = trim((string) ($data['supplier_name'] ?? ''));
            unset($data['stock'], $data['expiry_date'], $data['category_name'], $data['supplier_name']);

            if ($categoryName !== '') {
                $data['category_id'] = Category::firstOrCreate(['shop_id' => $user->shop_id, 'name' => $categoryName])->id;
            }
            if ($supplierName !== '') {
                $data['supplier_id'] = Supplier::firstOrCreate(
                    ['shop_id' => $user->shop_id, 'name' => $supplierName],
                    ['created_by' => $user->id],
                )->id;
            }
            if (($data['vat_category'] ?? null) === 'zero-rated') $data['vat_category'] = 'zero';

            $product = Product::create([...$data, 'shop_id' => $user->shop_id, 'created_by' => $user->id, 'stock' => 0]);
            if ($openingStock > 0) {
                $this->stockService->receive($product, $openingStock, (float) $product->buying_price, $user, [
                    'supplier_id' => $product->supplier_id,
                    'expiry_date' => $product->track_expiry ? $expiryDate : null,
                    'note' => 'Opening stock for newly created product',
                ]);
            }
            $this->dashboardCache->invalidateAfterCommit((int) $user->shop_id);
            $product = $product->refresh()->load(['category', 'supplier']);
            app()->terminating(function () use ($user, $product): void {
                $fresh = Product::query()->find($product->id);
                if (! $fresh) return;
                $this->notificationService->checkLowStock($fresh);
                $this->notificationService->checkExpiringSoon(30, $user->shop_id, $fresh->id);
                $this->activityLogger->log($user, 'product.created', $fresh, null, $fresh->only(['name', 'sku', 'barcode', 'selling_price']));
            });

            return $product;
        });
    }

    public function update(Product $product, User $user, array $data): Product
    {
        return DB::transaction(function () use ($product, $user, $data) {
            $before = $product->only(['name', 'category_id', 'supplier_id', 'buying_price', 'selling_price', 'reorder_level', 'vat_category', 'active']);
            $categoryName = trim((string) ($data['category_name'] ?? ''));
            if ($categoryName !== '') {
                $data['category_id'] = Category::firstOrCreate(['shop_id' => $user->shop_id, 'name' => $categoryName])->id;
            }
            if (array_key_exists('supplier_name', $data)) {
                $supplierName = trim((string) $data['supplier_name']);
                $data['supplier_id'] = $supplierName === '' ? null : Supplier::firstOrCreate(
                    ['shop_id' => $user->shop_id, 'name' => $supplierName],
                    ['created_by' => $user->id],
                )->id;
            }
            unset($data['category_name'], $data['supplier_name'], $data['stock'], $data['expiry_date']);
            if (($data['vat_category'] ?? null) === 'zero-rated') $data['vat_category'] = 'zero';
            $product->update($data);
            $this->dashboardCache->invalidateAfterCommit((int) $user->shop_id);
            $product = $product->refresh();
            $after = $product->only(array_keys($before));
            app()->terminating(function () use ($user, $product, $before, $after): void {
                $fresh = Product::query()->find($product->id);
                if (! $fresh) return;
                $this->notificationService->checkLowStock($fresh);
                $this->activityLogger->log($user, 'product.updated', $fresh, $before, $after);
            });

            return $product;
        });
    }

    public function deactivate(Product $product, User $user): Product
    {
        return DB::transaction(function () use ($product, $user) {
            $before = ['active' => $product->active];
            $product->update(['active' => false]);
            $this->dashboardCache->invalidateAfterCommit((int) $user->shop_id);
            $product = $product->refresh();
            app()->terminating(fn () => $this->activityLogger->log($user, 'product.deactivated', $product, $before, ['active' => false]));

            return $product;
        });
    }
}
